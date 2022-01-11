import React, { useContext, useEffect, useRef, useState } from "react";
// import styles from "./MainPage.module.css";
import Stack from "@mui/material/Stack";
import { Button, Divider } from "@mui/material";
import QRCode from "qrcode.react"
import $ from 'jquery'
import './MainPage.css'
import Info from "../Info/Info";
import { joinSpace, addMessage, displayStatus  } from "../../utils/util";
import Chat from "../Chat/Chat";
import Graph from "../Graph/Graph";
// import { SocketContext } from "../../socketContext";
import { extractUrlParameter, makeLabel, makeUrl, makeUrlParams, updateLayout  } from "./MainPage.logic";
import { getLocalStream } from "../../utils/utils.media";
import File from "../File/File";
import Video from "../Video/Video";
import { io } from "socket.io-client";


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

function MainPage() {
// const {socket} = useContext(SocketContext)

  const space = useRef({})
  const socket = useRef({})
  const state = useRef(STATE_INIT)
  const dataChannels = useRef({})
  const peerConnections = useRef({})
  
  const [isQRCode, setIsQRCode] = useState(false)
  // const [fileName, setFileName] = useState("선택된 파일 없음");
  const [isCreateGraph, setIsCreateGraph] = useState(false)
  const [remoteStreams, setRemoteStreams] = useState([])


  const appendScript = (scriptToAppend) => {
    const script = document.createElement("script");
    script.type = 'text/javascript'
    script.src = scriptToAppend;
    // script.async = true;
    document.body.appendChild(script);
  };

  useEffect(()=>{
    console.log(remoteStreams,'sssss')
  },[remoteStreams])

  useEffect(()=>{
   
    socket.current = io(`http://localhost:5500/` || 'https://localhost:5600/' || 'https://webrtc.zinnotech.com')

    /*********************************************
        * SOCKET
    *********************************************/

    socket.current.on('connect', function () {
      displayStatus(`socket connected to server : ${socket.current.id}`)
    });

    socket.current.on('join', function (data) {
      
      let address = data.address;
      let userID = data.userID;
    
      //set state
     state.current = STATE_JOINED
      // update UI
      updateSpace(address, userID, state.current);
      initButtons(state.current);
      displaySpaceAddress();
      displaySpaceInfo();
      
      //mark self id
      space.current.self = userID;
      displayStatus(`${userID} joined space`);
      //request to room readiness
      socket.current.emit('check_ready', {address});
      generateQR();
      setIsQRCode(true)
    });
    
    socket.current.on('spaceList', function (spaces) {
      displayStatus(`there are ${Object.keys(spaces).length} spaces`);
    });
    
    socket.current.on('full', function () {
      displayStatus(`space is full`);
    });
    
    socket.current.on('leave', function (data) {
      let address = data.address;
      let userID = data.userID;
    
      state.current = STATE_LEFT
    
      disconnect(userID);
      updateSpace(address, userID, state.current);
      displaySpaceInfo();
      clearQR();
      
      if (peerConnections.current[userID]) {
        sendUserStatus(userID, 'pc', peerConnections.current[userID].signalingState || peerConnections.current[userID].readyState);
        sendUserStatus(userID, 'ice', peerConnections.current[userID].iceConnectionState);
      }
      
      displayStatus(`${userID} left space`);
    });
    
    socket.current.on('request_pc', function (data) {
      let from = data.from;
    
      displayStatus(`space is ready`);
    
      // create peer connection and candidate
      createPeerConnection(from);
    
      displaySpaceInfo();
    
      // create graph
      // createGraph();
      setIsCreateGraph(true)
    });
    
    socket.current.on('request_offer', function (data) {
      let to = data.to;
    
      displayStatus(`requested for an offer to ${to}`);
    
      // create data channel
      createDataChannel(to);
    
      // create offer
      createOffer(space.current.address, space.current.self, to);
    });
    
    socket.current.on('offer', function (event) {
      try {
        let from = event.from;
        let to = event.to;
        let sdp = event.sdp;
    
        displayStatus(`received an offer from ${from}`);
    
        // set remote desc
        peerConnections.current[from].setRemoteDescription(new RTCSessionDescription(sdp));
        displayStatus(`set remote description with user : ${from}`);
    
        // join data channel
        peerConnections.current[from].ondatachannel = function (event) {
          displayStatus(`join data channel with user : ${from}`);
          dataChannels.current[from] = event.channel;
    
          registerDataChannelCallback(from);
        };
    
        // answer : cross from and to
        createAnswer(space.current.address, to, from);
      } catch(e) {
        displayStatus('(ERROR)' + e.message);
      }
    });
    
    socket.current.on('answer', function (event) {
      let from = event.from;
      let sdp = event.sdp;
    
      displayStatus(`received an answer from user : ${from}`);
      displayStatus('set remote description');
      // set remote desc
      peerConnections.current[from].setRemoteDescription(new RTCSessionDescription(sdp));
    });
    
    socket.current.on('candidate', function (event) {
      createCandidate(event);
    });
    
    socket.current.on('status', function (data) {
      if (data) {
        updateUserStatus(data);
        displaySpaceInfo();
      }
    });


    socket.current.on('log', function (message) {
      displayStatus(`[SERVER MESSAGE] ${message}`);
      displayStatus(message);
    });

    // return (()=>{socket.current.close()})
  },[])


  useEffect(()=>{
    initButtons(state.current);
    appendScript("/lib/adapter.js");
    let autoJoinAddress = extractUrlParameter('address');
    if (autoJoinAddress) {

      //auto join
      $('#spaceNumber').val(autoJoinAddress);
      joinSpace(autoJoinAddress, socket, registerLocalStream);

    }
  },[])

  

// constants
// const USER_INIT = 0;
// const USER_HOST = 1;
// const USER_GUEST = 2;

const iceServers = {
  'iceServers': [
    {'urls': 'stun:stun.services.mozilla.com'},
    {'urls': 'stun:stun.l.google.com:19302'},
    {'urls': 'stun:stun.because-why-not.com:443'},
    {'urls': 'turn:turn1.zinnotech.com',
      'credential': 'zinnortc',
      'username': 'zinnortcpw'
    }
  ]
}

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


function generateQR() {

  let params = makeUrlParams('&type=REMOTE',space);
  let info = `${url}${params}`

  if (info) {
qrCode = <QRCode
  value={info}
  level={"H"}
  bgColor={"#ffffff"}
  fgColor={"#5868bf"}
  size={128}
/>
    return qrCode
  } else {
    alert('QR generate error');
  }
}

function clearQR() {
  setIsQRCode(false)
}


function addVideoElement(id, stream) {
  let targetID = id || socket.current.id;
 
  //assign stream to new HTML video element
  var vidElement = document.createElement('video');
  vidElement.setAttribute('id', 'vid_' + targetID);
  vidElement.setAttribute('autoplay', '');
  vidElement.setAttribute('muted', '');
  vidElement.setAttribute('playsinline', '');
  vidElement.srcObject = stream;
  
  var vidContainer = document.createElement('div');
  vidContainer.setAttribute('id', 'remoteVideo_' + targetID);
  vidContainer.setAttribute('class', 'videoContainer');
  vidContainer.appendChild(vidElement);
  vidContainer.appendChild(makeLabel(targetID));

  document.getElementById('videos').appendChild(vidContainer);
  updateLayout(peerConnections);
}

function removeVideoElement(id) {
  if (document.querySelectorAll(`#remoteVideo_${id}`).length > 0){
    document.getElementById('videos').removeChild(document.getElementById('remoteVideo_' + id));
    updateLayout(peerConnections);
  }
}


function initButtons(state) {
let totalButtons = ['create', 'join', 'leave', 'send', 'video-onoff', 'audio-onoff', 'screen-share'];
let enables = [];

// set button status
switch (state) {
  case STATE_INIT:
    // enables : create, join
    enables = ['create', 'join'];
    break;
  case STATE_JOINED:
    // enables : change space name, disconnect, change user name, send
    enables = ['leave', 'send', 'video-onoff', 'audio-onoff', 'screen-share'];
    break;
  default:
    console.log('Error: cannot define Button state')
}

  //apply button status
  totalButtons.map((button) => {
    if (enables.indexOf(button) == -1) {
      document.querySelector(`#${button}`).disabled = true
    } else {
      document.querySelector(`#${button}`).disabled = false
    }
  })
}

function sendUserStatus(userID, type, status) {
  let address = space.current.address;
  
  let statusPc = null;
  let statusIce = null;
  let statusConnection = null;

  if (type == 'pc'){
    statusPc = status;
  } else if (type == 'ice'){
    statusIce = status;
  } else if (type == 'connection'){
    statusConnection = status;
  }
  socket.current.emit('status', {address, userID, type, status});
}

async function registerLocalStream() {
  try {
    if (localStream == null) {
      // get local stream
      localStream = await getLocalStream();
      console.log(localStream,'ddd')
      // playback local stream
      // localVideo.srcObject = localStream;
      addVideoElement(null, localStream);
      displayStatus('local stream playback registered successfully');
    }
  } catch (e) {
    displayStatus('error opening video camera', e);
  }
}

function registerRemoteStream(id, stream) {
  addVideoElement(id, stream);
  // remoteVideo1.srcObject = remoteStream;
  setRemoteStreams((prev)=>[{stream,id},...prev])
  
  displayStatus('remote stream playback registered successfully');
}

function createPeerConnection(targetUser) {
  try {
    //check existance
    if(space.current.self != targetUser && !peerConnections.current[targetUser]) {
      //create peer connection
      peerConnections.current[targetUser] = new RTCPeerConnection(iceServers);

      //update status
      sendUserStatus(targetUser, 'pc', peerConnections.current[targetUser].signalingState || peerConnections.current[targetUser].readyState);
      sendUserStatus(targetUser, 'ice', peerConnections.current[targetUser].iceConnectionState);
  
      // add event handlers
      peerConnections.current[targetUser].onicecandidate = event => onIceCandidate(event, targetUser);
      peerConnections.current[targetUser].ontrack = async(event) => onRemoteStreamReceived(event, targetUser);
      localStream.getTracks().forEach(track => peerConnections.current[targetUser].addTrack(track, localStream));
      peerConnections.current[targetUser].onsignalingstatechange = event => onSignalStateChange(event, targetUser);
      peerConnections.current[targetUser].onconnectionstatechange = event => onConnectionStateChange(event, targetUser);
      peerConnections.current[targetUser].oniceconnectionstatechange = event => onIceStateChange(event, targetUser);
      
      displayStatus(`peer connection created with user : ${targetUser}`);
    }
  } catch (e) {
    displayStatus('(ERROR)' + e.message);
  }
}

function createDataChannel(targetUser) {
  //check existance
  if(space.current.self != targetUser && !dataChannels.current[targetUser]) {
    try {
      displayStatus(`data channel created with user : ${targetUser}`);

      dataChannels.current[targetUser] = peerConnections.current[targetUser].createDataChannel('message');

      registerDataChannelCallback(targetUser);
    } catch (e) {
      displayStatus('(ERROR)' + e.message);
    }
  }
}

function createCandidate(event) {
  try {
    let from = event.from;

    let iceCandidate = new RTCIceCandidate({
      sdpMLineIndex: event.label,
      candidate: event.candidate
    });

    peerConnections.current[from].addIceCandidate(iceCandidate);
    displayStatus(`add candidate info from uesr : ${from}`)
  } catch (e) {
    displayStatus('(ERROR)' + e.message);
  }
}

function registerDataChannelCallback(id) {
  // add event handlers
  dataChannels.current[id].onopen = event => onChannelStateChange(event, id);
  dataChannels.current[id].onclose = event =>  onChannelStateChange(event, id);
  dataChannels.current[id].onmessage = event =>  onChannelMessageReceive(event, id);
}

function createOffer(address, from, to) {
  const offerOptions = {
    offerToReceiveAudio: 1,
    offerToReceiveVideo: 1
  };

  displayStatus('creating offer...');
  
  if(space.current.self != to) {
    peerConnections.current[to].createOffer(offerOptions)
    .then(sessionDescription => {
      displayStatus('set local description');
      peerConnections.current[to].setLocalDescription(sessionDescription);
      displayStatus(`offer sent to user : ${to}`);
      socket.current.emit('offer', {
        type: 'offer',
        sdp: sessionDescription,
        space: address,
        from,
        to
      });
    })
    .catch(e => {
      displayStatus(`(ERROR)Offer, Failed to create session description: ${e.toString()}`);
    })
  }
}

function createAnswer(address, from, to) {
  try {
    displayStatus('create answer...');

    peerConnections.current[to].createAnswer()
      .then(sessionDescription => {
        displayStatus('set local description')
        peerConnections.current[to].setLocalDescription(sessionDescription);
        displayStatus(`answer sent to user : ${to}`)
        socket.current.emit('answer', {
          type: 'answer',
          sdp: sessionDescription,
          space: address,
          from,
          to
        });
      })
      .catch(error => {
        displayStatus(error)
      })
  } catch (e) {
    displayStatus(`(ERROR)Answer, Failed to create session description: ${e.toString()}`);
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
  let spaceAddressString = '';

  spaceAddressString = makeUrl(space);

  spaceAddressString += '</br>';
  
  $('#spaceAddress').html(spaceAddressString);
}

function displaySpaceInfo() {
  let spaceInfoString = '';
  let usersInfoString = '';
  let userCount;

  userCount = space.current.users.length ?? 0;

  // space info
  if (!space.current.address) {
    spaceInfoString = 'Space is not creted yet <br/>';
  } else {
    spaceInfoString = `${space.current.address} (${userCount} users)`
  }

  space.current.users.map(user=>{
    usersInfoString += user.id;
    if (user.id == space.current.host) {
      usersInfoString += ' (Host)';
    }

    usersInfoString += '\n';

    //status
    usersInfoString += ` - Peer: ${user.statusPc ?? 'N/A'}\n`;
    usersInfoString += ` - ICE: ${user.statusIce ?? 'N/A'}\n`;
    usersInfoString += ` - Connection: ${user.statusConnection ?? 'N/A'}\n`;
  })

  
  document.querySelector('#spaceInfo').innerText =(spaceInfoString)
  document.querySelector('#userInfo').textContent = (usersInfoString);
}

function updateSpace(address, userID, state) {
  if (!space.current.users) {
    space.current['users'] = [];
  }

  space.current.address = address;

  if (state == STATE_JOINED) {
    let user = {};
    user.id = userID;
    user.statusPc = null;
    user.statusIce = null;
    user.statusConnection = null;

    space.current.users.push(user);
  } else if (state == STATE_LEFT) {
    space.current.users = space.current.users.filter(user=>user.id != userID);

    if (space.current.users.length == 0) {
      space.current.host = null;
    }
  } else if (state == STATE_INIT) {
    space.current['users'] = [];
    space.current['host'] = null;
    space.current.address = null;
  }
}

function updateUserStatus(status) {
  space.current.users = status;
}

function validateUserName() {
  let userName = $('#userName').val()

  // check user name
  if (userName.length == 0) {
    userName = 'unknown'
  }

  return userName
}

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
    if (typeof event.data === 'string') {
      buf = window.buf = new Uint8ClampedArray(parseInt(event.data));
      count = 0;
      displayStatus('Expecting a total of ' + buf.byteLength + ' bytes');
      return;
    }

    let data = new Uint8ClampedArray(event.data);
    buf.set(data, count);

    count += data.byteLength;
    displayStatus('count: ' + count);

    if (count === buf.byteLength) {
      // we're done: all data chunks have been received
      displayStatus('Done. Rendering photo.');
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
    displayStatus('sending ice candidate');
    socket.current.emit('candidate', {
      type: 'candidate',
      label: event.candidate.sdpMLineIndex,
      id: event.candidate.sdpMid,
      candidate: event.candidate.candidate,
      space: space.current.address,
      from: space.current.self,
      to: targetID
    })
  }
}

function onRemoteStreamReceived(event, targetID) {    
  if ($(`#remoteVideo_${targetID}`).length == 0) {
    displayStatus(`remote stream received from ${targetID}`);
    
    let [remoteStream] = event.streams;
    console.log(remoteStream,'remote')
    registerRemoteStream(targetID, remoteStream);
  }
}

function onConnectionStateChange(event, targetID) {
  displayStatus(`connection state : ${peerConnections.current[targetID].connectionState}`);
  sendUserStatus(targetID, 'connection', peerConnections.current[targetID].connectionState);

  if (peerConnections.current[targetID].connectionState == 'disconnected') {
    displayStatus('DETECT DISCONNECT');
  }
}

function onSignalStateChange(event, targetID) {
  try {
    let state = peerConnections.current[targetID].signalingState || peerConnections.current[targetID].readyState;
    // setState(peerConnections.current[targetID].signalingState || peerConnections.current[targetID].readyState)
    displayStatus(`signal state : ${state}`);

    sendUserStatus(targetID, 'pc', state);
  } catch(e) {
    displayStatus('(ERROR)' + e.message);
  }
}



function onIceStateChange(event, targetID) {
  displayStatus(`ice state : ${peerConnections.current[targetID].iceConnectionState}`);
  sendUserStatus(targetID, 'ice', peerConnections.current[targetID].iceConnectionState);
}


function onIceConnectionStateChange(event, targetID) {
  displayStatus(`ICE event (${event}) from user ${targetID}`);
}

function disconnect(userID) {
  //check who left the room
  if(userID == space.current.self) {
    let pcIDs = Object.keys(peerConnections.current);
    for (let i=0; i<pcIDs.length; i++) {
      peerConnections.current[pcIDs[i]].close();
      peerConnections.current[pcIDs[i]] = null;
    }
    peerConnections.current = {};

    // detele all data channels because user(self) left the page
    let dcIDs = Object.keys(dataChannels.current);
    for (let i=0; i<dcIDs.length; i++) {
      dataChannels.current[dcIDs[i]].close();
      dataChannels.current[dcIDs[i]] = null;
    }
    dataChannels.current = {};
    
    space.current.self = null;
    space.current.users = [];

    //video
    pcIDs.map(id=>removeVideoElement(id));
    removeVideoElement(userID);

    localStream = null;
  } else {
    // peer connection
    if (peerConnections.current[userID]) {
      peerConnections.current[userID].close();
      peerConnections.current[userID] = null;
      delete peerConnections.current[userID];
    }

    //video
    removeVideoElement(userID);
  }
}

function onChannelStateChange(event, id) {
  if(dataChannels.current[id]) {
    const readyState = dataChannels.current[id].readyState;
    displayStatus('Send channel state is: ' + readyState);
    if (readyState === 'open') {
      displayStatus(`Channel opened with user : ${id}`);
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
      displayStatus('message received');
      let json = JSON.parse(event.data)
      addMessage(json.message, json.userID);
    }
  } catch (e) {
    displayStatus('(ERROR)' + e.message);
  }
}


  return (
    // <main className={`${styles.MainLayout} main_container`}>
    <main className='MainLayout'>
      <Stack className="child_left" divider={<Divider />}>
        <div className="videos" id="videos"></div>
        {/* <Video/> */}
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
        <section className='Log'>
          <textarea id="status" className='LogText' readOnly></textarea>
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

        <Chat 
          dataChannels={dataChannels}
          space={space}
        />
        <File
          dataChannels={dataChannels}
        />
      </Stack>
    </main>
  );
}

export default MainPage;

