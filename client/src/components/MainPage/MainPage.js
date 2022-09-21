import React, { useEffect, useRef, useState } from "react";
import "./MainPage.css";
import Info from "../Info/Info";
import QRCode from "qrcode.react";
import Chat from "../Chat/Chat";
import Graph from "../Graph/Graph";
import File from "../File/File";
import Stack from "@mui/material/Stack";
import { Divider } from "@mui/material";
import { joinSpace, addMessage, displayStatus } from "../../utils/utils";
import { makeLabel, updateLayout } from "./MainPage.logic";
import { getLocalStream } from "../../utils/utils.media";

import { io } from "socket.io-client";
import {
  extractUrlParameter,
  makeUrl,
  makeUrlParams,
} from "../../utils/utils.url";

const STATE_INIT = 0;
const STATE_JOINED = 1;
const STATE_LEFT = 2;

// Graph Variables
let bitrateSeries;
let bitrateGraph;
let headerrateSeries;
let packetSeries;
let packetGraph;
let lastResult;

const socket = io("localhost:5500");

function MainPage() {
  const space = useRef({});
  const state = useRef(STATE_INIT);

  const dataChannels = useRef({});
  const peerConnections = useRef({});
  const selfID = useRef();
  const [isQRCode, setIsQRCode] = useState(false);
  const [isCreateGraph, setIsCreateGraph] = useState(false);

  const [users, setUsers] = useState([]);
  const [spacesInfo, setSpacesInfo] = useState();

  let connectionStatus = {};

  const appendScript = (scriptToAppend) => {
    const script = document.createElement("script");
    script.type = "text/javascript";
    script.src = scriptToAppend;
    // script.async = true;
    document.body.appendChild(script);
  };

  // useEffect(() => {
  //   console.log(spacesInfo);
  // }, [spacesInfo]);

  useEffect(() => {
    /*********************************************
     * SOCKET
     *********************************************/

    socket.on("connect", function () {
      displayStatus(`socket connected to server : ${socket.id}`);
      initButtons(state.current);
      appendScript("/lib/adapter.js");
      let autoJoinAddress = extractUrlParameter("address");
      if (autoJoinAddress) {
        //auto join
        // $('#spaceNumber').val(autoJoinAddress);
        document.querySelector("#spaceNumber").value = autoJoinAddress;
        joinSpace(autoJoinAddress, socket, registerLocalStream);
      }
    });

    socket.on("disconnect", function (reason) {
      displayStatus(`socket disconnected`);
      if (reason === "io server disconnect") {
        // the disconnection was initiated by the server, you need to reconnect manually
        socket.connect();
      }
    });

    socket.on("connect_failed", () => {
      displayStatus(`socket reconnection_attempt`);
    });

    socket.on("reconnect", () => {
      displayStatus(`socket reconnect`);
    });

    socket.on("joined", function (data) {
      // let address = data.address;
      let spaceID = data.spaceID;
      let userID = data.userID;
      selfID.current = data.userID;
      createUserConnectionStatus(selfID.current);
      //set state
      state.current = STATE_JOINED;

      // update UI
      updateSpace(spaceID, userID, state.current);
      initButtons(state.current);
      displaySpaceAddress();
      displaySpaceInfo();

      //mark self id
      space.current.self = userID;
      displayStatus(`${userID} joined space`);

      updateConnectionStatus(userID);

      socket.emit("space_info", [connectionStatus, spaceID, userID]);
      console.log({ spaceID });
      //request to room readiness
      socket.emit("check_ready", { spaceID });
      generateQR();
      setIsQRCode(true);
    });

    socket.on("full", function () {
      displayStatus(`space is full`);
    });

    socket.on("leave", function (data) {
      let spaceID = data.spaceID;
      let userID = data.userID;

      state.current = STATE_LEFT;

      disconnect(userID);
      updateSpace(spaceID, userID, state.current);
      displaySpaceInfo();
      clearQR();

      if (peerConnections.current[userID]) {
        sendUserStatus(
          userID,
          "connection",
          peerConnections.current[userID].connectionState
        );

        sendUserStatus(
          userID,
          "pc",
          peerConnections.current[userID].signalingState ||
            peerConnections.current[userID].readyState
        );
        sendUserStatus(
          userID,
          "ice",
          peerConnections.current[userID].iceConnectionState
        );
      }

      displayStatus(`${userID} left space`);
    });

    socket.on("request_pc", function (data) {
      // peer connection을 할 대상
      let other = data.other;

      let user = {};
      user.id = other;
      user.statusPc = null;
      user.statusIce = null;
      user.statusConnection = null;
      space.current.users.push(user);
      setUsers([...users, user]);
      displayStatus(`space is ready`);

      // create peer connection and candidate
      createPeerConnection(other);

      displaySpaceInfo();

      // create graph
      // createGraph();
      setIsCreateGraph(true);
    });

    socket.on("request_offer", function (data) {
      let other = data.other;

      displayStatus(`requested for an offer to ${other}`);

      // create data channel
      createDataChannel(other);

      // create offer
      createOffer(space.current.spaceID, space.current.self, other);
    });

    socket.on("relay_offer", function (event) {
      try {
        let target = event.target;
        let other = event.other;
        let sdp = { sdp: event.sdp, type: event.type };

        displayStatus(`received an offer from ${other}`);

        createUserConnectionStatus(other);

        // set remote desc
        peerConnections.current[other].setRemoteDescription(
          new RTCSessionDescription(sdp)
        );
        displayStatus(`set remote description with user : ${other}`);

        // join data channel
        peerConnections.current[other].ondatachannel = function (event) {
          displayStatus(`join data channel with user : ${other}`);
          dataChannels.current[other] = event.channel;

          registerDataChannelCallback(other);
        };

        // answer : cross from and to
        createAnswer(space.current.spaceID, other, target);
      } catch (e) {
        displayStatus("(ERROR)" + e.message);
      }
    });

    socket.on("relay_answer", function (event) {
      // let from = event.from;
      let other = event.other;
      let sdp = { sdp: event.sdp, type: event.type };

      displayStatus(`received an answer from user : ${other}`);
      displayStatus("set remote description");
      // set remote desc
      peerConnections.current[other].setRemoteDescription(
        new RTCSessionDescription(sdp)
      );
    });

    socket.on("relay_candidate", function (event) {
      createCandidate(event);
    });

    socket.on("status", function (data) {
      if (data) {
        updateUserStatus(data);
        displaySpaceInfo();
      }
    });

    socket.on("log", function (message) {
      displayStatus(`[SERVER MESSAGE] ${message}`);
      displayStatus(message);
    });

    // socket.on("space_list", function (spaces) {
    //   displaySpacesInfo(spaces);
    //   console.warn(spaces);
    //   // setSpaces(spaces);
    //   displayStatus(`there are ${Object.keys(spaces).length} spaces`);
    // });

    socket.on("update_space_list", (spaces) => {
      console.log("update space list");
      console.log(spaces);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  // constants
  // const USER_INIT = 0;
  // const USER_HOST = 1;
  // const USER_GUEST = 2;

  const iceServers = {
    iceServers: [
      { urls: "stun:stun.services.mozilla.com" },
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun.because-why-not.com:443" },
      {
        urls: "turn:turn1.zinnotech.com",
        credential: "zinnortc",
        username: "zinnortcpw",
      },
    ],
  };

  // webRTC variables
  let localStream;
  // let remoteStreams = {};
  // let files;
  // let isScreenshare = false;

  // address
  let url;
  let qrCode = null;

  // video
  // let localVideo = document.querySelector('video#localVideo');
  // let remoteVideo1 = document.querySelector('video#remoteVideo1');
  // let remoteVideo2 = document.querySelector('video#remoteVideo2');
  // let remoteVideo3 = document.querySelector('video#remoteVideo3');

  url = window.location.href;

  /*********************************************
   * CUSTOM FUNCTION
   *********************************************/

  const createUserConnectionStatus = (userID) => {
    if (!connectionStatus[userID]) {
      let status = {
        isUsingTurn: false,
        isPeerConnection: false,
        isDataChannel: false,
      };

      connectionStatus[userID] = status;
    }
  };

  const updateConnectionStatus = (userID, isUsingTurn) => {
    const spaceID = space.current.spaceID;
    if (userID != null) {
      createUserConnectionStatus(userID);
      if (isUsingTurn != null) {
        connectionStatus[userID].isUsingTurn = isUsingTurn;
      }

      if (
        peerConnections.current[userID] &&
        peerConnections.current[userID].iceConnectionState === "connected"
      ) {
        connectionStatus[userID].isPeerConnection = true;
        //check my status
        if (connectionStatus[selfID.current].isPeerConnection === false) {
          connectionStatus[selfID.current].isPeerConnection = true;
        }
      } else if (
        peerConnections.current[userID] &&
        peerConnections.current[userID].iceConnectionState === "closed"
      ) {
        // delete disconnected user
        delete connectionStatus[userID];
      } else {
        connectionStatus[userID].isPeerConnection = false;
      }
    }
    socket.emit("space_info", [connectionStatus, spaceID, userID]);

    // socket.emit("space_info", [connectionStatus, spaceID, userID]);
    // console.log("asd123", connectionStatus);
  };

  function generateQR() {
    let params = makeUrlParams("&type=REMOTE", space);
    let info = `${url}${params}`;

    if (info) {
      qrCode = (
        <QRCode
          value={info}
          level={"H"}
          bgColor={"#ffffff"}
          fgColor={"#5868bf"}
          size={64}
        />
      );
      return qrCode;
    } else {
      alert("QR generate error");
    }
  }

  function clearQR() {
    setIsQRCode(false);
  }

  function addVideoElement(id, stream, kind) {
    let targetID = id || socket.id;

    //assign stream to new HTML video element
    var vidElement = document.createElement("video");
    vidElement.setAttribute("id", "vid_" + targetID);
    vidElement.setAttribute("autoplay", "");
    vidElement.setAttribute("muted", "");
    vidElement.setAttribute("playsinline", "");
    vidElement.srcObject = stream;

    if (kind === "audio") return;

    var vidContainer = document.createElement("div");
    vidContainer.setAttribute("id", "remoteVideo_" + targetID);
    vidContainer.setAttribute("class", "videoContainer");
    vidContainer.appendChild(vidElement);
    vidContainer.appendChild(makeLabel(targetID));

    document.getElementById("videos").appendChild(vidContainer);
    updateLayout(peerConnections);
  }

  function removeVideoElement(id) {
    if (document.querySelectorAll(`#remoteVideo_${id}`).length > 0) {
      document
        .getElementById("videos")
        .removeChild(document.getElementById("remoteVideo_" + id));
      updateLayout(peerConnections);
    }
  }

  function initButtons(state) {
    let totalButtons = [
      "create",
      "join",
      "leave",
      "send",
      "video-onoff",
      "audio-onoff",
      "screen-share",
    ];
    let enables = [];

    // set button status
    switch (state) {
      case STATE_INIT:
        // enables : create, join
        enables = ["create", "join"];
        break;
      case STATE_JOINED:
        // enables : change space name, disconnect, change user name, send
        enables = [
          "leave",
          "send",
          "video-onoff",
          "audio-onoff",
          "screen-share",
        ];
        break;
      default:
        console.log("Error: cannot define Button state");
    }

    //apply button status
    totalButtons.map((button) => {
      if (enables.indexOf(button) === -1) {
        document.querySelector(`#${button}`).disabled = true;
      } else {
        document.querySelector(`#${button}`).disabled = false;
      }
    });
  }

  function sendUserStatus(userID, type, status) {
    let spaceID = space.current.spaceID;
    let statusPc = null;
    let statusIce = null;
    let statusConnection = null;

    let user = space.current.users.find((user) => {
      return user.id === userID;
    });

    if (type === "pc") {
      statusPc = status;

      user.statusPc = statusPc;
    } else if (type === "ice") {
      // statusIce = status;
      user.statusIce = status;
    } else if (type === "connection") {
      statusConnection = status;
      user.statusConnection = statusConnection;
    }
    socket.emit("status", { spaceID, userID, type, status });
  }

  async function registerLocalStream() {
    try {
      if (localStream == null) {
        // get local stream
        localStream = await getLocalStream();
        // playback local stream
        // localVideo.srcObject = localStream;
        addVideoElement(null, localStream);
        displayStatus("local stream playback registered successfully");
      }
    } catch (e) {
      displayStatus("error opening video camera", e);
    }
  }

  function registerRemoteStream(id, stream, kind) {
    addVideoElement(id, stream, kind);
    // remoteVideo1.srcObject = remoteStream;
    displayStatus("remote stream playback registered successfully");
  }

  function createPeerConnection(targetUser) {
    try {
      //check existance
      if (
        space.current.self !== targetUser &&
        !peerConnections.current[targetUser]
      ) {
        //create peer connection
        peerConnections.current[targetUser] = new RTCPeerConnection(iceServers);
        //update status
        sendUserStatus(
          targetUser,
          "pc",
          peerConnections.current[targetUser].signalingState ||
            peerConnections.current[targetUser].readyState
        );
        sendUserStatus(
          targetUser,
          "ice",
          peerConnections.current[targetUser].iceConnectionState
        );

        // add event handlers
        peerConnections.current[targetUser].onicecandidate = (event) =>
          onIceCandidate(event, targetUser);
        peerConnections.current[targetUser].ontrack = async (event) =>
          onRemoteStreamReceived(event, targetUser);
        localStream
          .getTracks()
          .forEach((track) =>
            peerConnections.current[targetUser].addTrack(track, localStream)
          );
        peerConnections.current[targetUser].onsignalingstatechange = (event) =>
          onSignalStateChange(event, targetUser);
        peerConnections.current[targetUser].onconnectionstatechange = (event) =>
          onConnectionStateChange(event, targetUser);
        peerConnections.current[targetUser].oniceconnectionstatechange = (
          event
        ) => onIceStateChange(event, targetUser);

        displayStatus(`peer connection created with user : ${targetUser}`);
      }
    } catch (e) {
      displayStatus("(ERROR)" + e.message);
    }
  }

  function createDataChannel(targetUser) {
    //check existance
    if (
      space.current.self !== targetUser &&
      !dataChannels.current[targetUser]
    ) {
      try {
        displayStatus(`data channel created with user : ${targetUser}`);

        dataChannels.current[targetUser] =
          peerConnections.current[targetUser].createDataChannel("message");

        registerDataChannelCallback(targetUser);
      } catch (e) {
        displayStatus("(ERROR)" + e.message);
      }
    }
  }

  function createCandidate(event) {
    try {
      // let from = event.from;
      let other = event.other;

      let iceCandidate = new RTCIceCandidate({
        sdpMLineIndex: event.label,
        candidate: event.candidate,
      });

      peerConnections.current[other].addIceCandidate(iceCandidate);
      displayStatus(`add candidate info from uesr : ${other}`);
    } catch (e) {
      displayStatus("(ERROR)" + e.message);
    }
  }

  function registerDataChannelCallback(id) {
    // add event handlers
    dataChannels.current[id].onopen = (event) =>
      onChannelStateChange(event, id);
    dataChannels.current[id].onclose = (event) =>
      onChannelStateChange(event, id);
    dataChannels.current[id].onmessage = (event) =>
      onChannelMessageReceive(event, id);
  }

  function createOffer(spaceID, target, other) {
    const offerOptions = {
      offerToReceiveAudio: 1,
      offerToReceiveVideo: 1,
    };

    displayStatus("creating offer...");

    if (space.current.self !== other) {
      peerConnections.current[other]
        .createOffer(offerOptions)
        .then((sessionDescription) => {
          displayStatus("set local description");
          peerConnections.current[other].setLocalDescription(
            sessionDescription
          );
          displayStatus(`offer sent to user : ${other}`);
          socket.emit("offer", {
            type: "offer",
            sdp: sessionDescription.sdp,
            type: sessionDescription.type,
            spaceID: spaceID,
            target,
            other,
          });
        })
        .catch((e) => {
          displayStatus(
            `(ERROR)Offer, Failed to create session description: ${e.toString()}`
          );
        });
    }
  }

  function createAnswer(spaceID, other, target) {
    try {
      displayStatus("create answer...");

      peerConnections.current[other]
        .createAnswer()
        .then((sessionDescription) => {
          displayStatus("set local description");
          peerConnections.current[other].setLocalDescription(
            sessionDescription
          );
          displayStatus(`answer sent to user : ${other}`);
          socket.emit("answer", {
            type: "answer",
            sdp: sessionDescription.sdp,
            type: sessionDescription.type,
            spaceID: spaceID,
            other,
            target,
          });
        })
        .catch((error) => {
          displayStatus(error);
        });
    } catch (e) {
      displayStatus(
        `(ERROR)Answer, Failed to create session description: ${e.toString()}`
      );
    }
  }

  // async function joinSpace(address) {

  //   // get local stream
  //   await registerLocalStream();

  //   if (!address) {
  //     socket.current.emit('join');
  //   } else {

  //     socket.current.emit('join', {address});
  //   }
  // }

  function displaySpaceAddress() {
    let spaceAddressString = "";

    spaceAddressString = makeUrl(space);

    spaceAddressString += "</br>";

    // $('#spaceAddress').html(spaceAddressString);
    document.querySelector("#spaceAddress").textContent = spaceAddressString;
  }

  function displaySpaceInfo() {
    let spaceInfoString = "";
    let usersInfoString = "";
    let userCount;

    userCount = space.current.users.length ?? 0;

    // space info
    if (!space.current.spaceID) {
      spaceInfoString = "Space is not created yet <br/>";
    } else {
      spaceInfoString = `${space.current.spaceID} (${userCount} users)`;
    }

    space.current.users.map((user) => {
      usersInfoString += user.id;
      if (user.id === space.current.host) {
        usersInfoString += " (Host)";
      }

      usersInfoString += "\n";

      //status
      usersInfoString += ` - Peer: ${user.statusPc ?? "N/A"}\n`;
      usersInfoString += ` - ICE: ${user.statusIce ?? "N/A"}\n`;
      usersInfoString += ` - Connection: ${user.statusConnection ?? "N/A"}\n`;
    });

    document.querySelector("#spaceInfo").innerText = spaceInfoString;
    document.querySelector("#userInfo").textContent = usersInfoString;
  }

  function displaySpacesInfo(spaces) {
    if (spaces[space.current.spaceID]) {
      let spacesInfoContent = ``;

      for (const space in spaces) {
        // console.log(spaces[space]);
        spacesInfoContent += space;

        spacesInfoContent += "\n";

        for (const user in spaces[space]) {
          spacesInfoContent += `  User ID: ${user}`;

          spacesInfoContent += "\n";

          spacesInfoContent += `    - Peer: ${spaces[space][user].peerConnection}\n`;
          spacesInfoContent += `    - Using TURN: ${spaces[space][user].usingTURN}\n`;
        }
        spacesInfoContent += "\n";
      }
      document.querySelector("#spacesInfo").textContent = spacesInfoContent;
    }
  }

  function updateSpace(spaceID, userID, state) {
    if (!space.current.users) {
      space.current["users"] = [];
    }

    space.current.spaceID = spaceID;

    if (state === STATE_JOINED) {
      let user = {};
      user.id = userID;
      user.statusPc = null;
      user.statusIce = null;
      user.statusConnection = null;

      space.current.users.push(user);
      setUsers([...users, user]);
    } else if (state === STATE_LEFT) {
      space.current.users = space.current.users.filter(
        (user) => user.id !== userID
      );

      if (space.current.users.length === 0) {
        space.current.host = null;
      }
    } else if (state === STATE_INIT) {
      space.current["users"] = [];
      space.current["host"] = null;
      space.current.spaceID = null;
    }
  }

  function updateUserStatus(status) {
    space.current.users = status;
  }

  // function validateUserName() {
  //   let userName = $('#userName').val()

  //   // check user name
  //   if (userName.length == 0) {
  //     userName = 'unknown'
  //   }

  //   return userName
  // }

  // function isUUID(uuid) {
  //   let s = '' + uuid;

  //   s = s.match('^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$');
  //   if (s === null) {
  //     return false;
  //   }
  //   return true;
  // }

  function receiveDataChromeFactory() {
    let buf, count;

    return function onmessage(event) {
      if (typeof event.data === "string") {
        buf = window.buf = new Uint8ClampedArray(parseInt(event.data));
        count = 0;
        displayStatus("Expecting a total of " + buf.byteLength + " bytes");
        return;
      }

      let data = new Uint8ClampedArray(event.data);
      buf.set(data, count);

      count += data.byteLength;
      displayStatus("count: " + count);

      if (count === buf.byteLength) {
        // we're done: all data chunks have been received
        displayStatus("Done. Rendering photo.");
        // renderPhoto(buf);
      }
    };
  }

  // const handleFile = (event) => {
  //   const fileList = event.target.files;

  //     //init files
  //   files = [];

  //   if(loadSelectedFiles(fileList)) {
  //     // activate send file button
  //   }
  // }

  /*********************************************
   * SIGNALING FUNCTIONS
   *********************************************/
  // handler functions
  function onIceCandidate(event, targetID) {
    if (event.candidate) {
      displayStatus("sending ice candidate");

      socket.emit("candidate", {
        type: "candidate",
        label: event.candidate.sdpMLineIndex,
        id: event.candidate.sdpMid,
        candidate: event.candidate.candidate,
        spaceID: space.current.spaceID,
        // space: space.current.spaceID,
        other: targetID,
        target: space.current.self,
        // from: space.current.self,
        // to: targetID
      });

      //request all spaces info
      // socket.emit("request_space_list", { spaceID: space.current.spaceID });
    }
  }

  function onRemoteStreamReceived(event, targetID) {
    // if ($(`#remoteVideo_${targetID}`).length == 0) {
    if (document.getElementById(`remoteVideo_${targetID}`) === null) {
      displayStatus(`remote stream received from ${targetID}`);

      let [remoteStream] = event.streams;

      registerRemoteStream(targetID, remoteStream, event.track.kind);
    }
  }

  function onConnectionStateChange(event, targetID) {
    displayStatus(
      `connection state : ${peerConnections.current[targetID].connectionState}`
    );
    sendUserStatus(
      targetID,
      "connection",
      peerConnections.current[targetID].connectionState
    );

    if (peerConnections.current[targetID].connectionState === "disconnected") {
      displayStatus("DETECT DISCONNECT");
    }
  }

  function onSignalStateChange(event, targetID) {
    try {
      let state =
        peerConnections.current[targetID].signalingState ||
        peerConnections.current[targetID].readyState;
      displayStatus(`signal state : ${state}`);

      sendUserStatus(targetID, "pc", state);
    } catch (e) {
      displayStatus("(ERROR)" + e.message);
    }
  }

  function onIceStateChange(event, targetID) {
    displayStatus(
      `ice state : ${peerConnections.current[targetID].iceConnectionState}`
    );
    sendUserStatus(
      targetID,
      "ice",
      peerConnections.current[targetID].iceConnectionState
    );

    updateConnectionStatus(targetID);
  }

  function onIceConnectionStateChange(event, targetID) {
    displayStatus(`ICE event (${event}) from user ${targetID}`);
  }

  function disconnect(userID) {
    //check who left the room

    if (userID === space.current.self) {
      let pcIDs = Object.keys(peerConnections.current);
      for (let i = 0; i < pcIDs.length; i++) {
        peerConnections.current[pcIDs[i]].close();
        peerConnections.current[pcIDs[i]] = null;
      }

      peerConnections.current = {};
      // detele all data channels because user(self) left the page
      let dcIDs = Object.keys(dataChannels.current);
      for (let i = 0; i < dcIDs.length; i++) {
        dataChannels.current[dcIDs[i]].close();
        dataChannels.current[dcIDs[i]] = null;
      }
      dataChannels.current = {};

      space.current.self = null;
      space.current.users = [];

      //video
      pcIDs.map((id) => removeVideoElement(id));
      removeVideoElement(userID);

      localStream = null;
      updateConnectionStatus(userID);
    } else {
      // peer connection
      if (peerConnections.current[userID]) {
        peerConnections.current[userID].close();
        updateConnectionStatus(userID);
        peerConnections.current[userID] = null;
        delete peerConnections.current[userID];
      }

      //video
      removeVideoElement(userID);
    }
  }

  function onChannelStateChange(event, id) {
    if (dataChannels.current[id]) {
      const readyState = dataChannels.current[id].readyState;
      displayStatus("Send channel state is: " + readyState);
      if (readyState === "open") {
        displayStatus(`Channel opened with user : ${id}`);
        updateConnectionStatus(id);
        // do enable buttons if needed
      } else {
        displayStatus(`Channel closed with user : ${id}`);
        // do disable buttons if needed
        dataChannels.current[id].close();
        delete dataChannels.current[id];
      }
    }
  }

  function onChannelMessageReceive(event, id) {
    try {
      if (event.data) {
        displayStatus("message received");
        let json = JSON.parse(event.data);
        addMessage(json.message, json.userID);
      }
    } catch (e) {
      displayStatus("(ERROR)" + e.message);
    }
  }

  return (
    <main className="MainLayout">
      <Stack className="child_left" divider={<Divider />}>
        <div className="videos" id="videos"></div>

        <Graph
          isCreateGraph={isCreateGraph}
          peerConnections={peerConnections}
          bitrateSeries={bitrateSeries}
          bitrateGraph={bitrateGraph}
          headerrateSeries={headerrateSeries}
          packetSeries={packetSeries}
          packetGraph={packetGraph}
          lastResult={lastResult}
        />
        <section className="Log">
          <textarea id="status" className="LogText" readOnly></textarea>
        </section>
      </Stack>
      <Stack className="child_right" divider={<Divider />}>
        <Info
          socket={socket}
          space={space}
          peerConnections={peerConnections}
          state={state}
          disconnect={disconnect}
          updateSpace={updateSpace}
          displaySpaceInfo={displaySpaceInfo}
          initButtons={initButtons}
          registerLocalStream={registerLocalStream}
          isQRCode={isQRCode}
          generateQR={generateQR}
        />

        <Chat dataChannels={dataChannels} space={space} />
        <File dataChannels={dataChannels} />
      </Stack>
    </main>
  );
}

export default MainPage;
