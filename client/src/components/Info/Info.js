import React, { useRef } from "react";
import { displayStatus, joinSpace } from "../../utils/utils";
import {
  getConnectedDevices,
  openCamera,
  openScreen,
} from "../../utils/utils.media";
import InfoButton from "./InfoButton";
import "./Info.css";
const STATE_INIT = 0;

function Info(props) {
  const addressInput = useRef();
  const spaceAddressText = useRef();
  let isScreenshare = false;

  function toggleStreaming(type) {
    let video = document.getElementById(`vid_${props.space.current.self}`);
    if (video) {
      video.srcObject.getTracks().forEach((track) => {
        if (track.kind === type) {
          track.enabled = !track.enabled;
          displayStatus(`${type} is ${track.enabled ? "enabled" : "disabled"}`);
        }
      });
    }
  }

  async function toggleScreenShare() {
    let video = document.getElementById(`vid_${props.space.current.self}`);
    let stream;

    if (isScreenshare) {
      const cameras = await getConnectedDevices("videoinput");
      stream = await openCamera(cameras[0].deviceId);
    } else {
      stream = await openScreen();
    }

    if (stream && video) {
      isScreenshare = !isScreenshare;

      let videoTrack = stream.getVideoTracks()[1];

      let pcs = Object.keys(props.peerConnections.current);
      //request to update peer's video track
      pcs.forEach((id) => {
        let pc = props.peerConnections.current[id];
        var sender = pc.getSenders().find(function (s) {
          return s.track.kind === videoTrack.kind;
        });
        console.log("found sender:", sender);
        sender.replaceTrack(videoTrack);
      });

      //update my video track
      video.srcObject = stream;
    }
  }

  function clearSpaceAddress() {
    spaceAddressText.current.innerText = "";
  }

  /*********************************************
   * USER EVENT
   *********************************************/

  const handleCreate = () => {
    //check socket connection
    if (!props.socket.connected) {
      props.socket.connect();
    }
    joinSpace(null, props.socket, props.registerLocalStream, props.space.current.self);
  };

  const handleJoin = async (addressInput) => {
    let spaceAddress = addressInput;

    //check uuid, user can only join space with uuid
    if (spaceAddress.length === 0) {
      alert("Please type a space id");
    } else {
      joinSpace(spaceAddress, props.socket, props.registerLocalStream, props.space.current.self);
    }
  };

  const handleLeave = () => {
    props.socket.emit(
      "leave",
      props.space.current.spaceID,
      props.space.current.self
    );

    props.state.current = STATE_INIT;

    props.disconnect(props.space.current.self);
    props.updateSpace(
      props.space.current.spaceID,
      props.space.current.self,
      props.state.current
    );
    props.displaySpaceInfo();
    displayStatus(`${props.space.current.self} left space`);
    clearSpaceAddress();

    props.state.current = STATE_INIT;

    props.initButtons(props.state.current);
    displayStatus(`buttons are initialized`);
  };

  const handleVideoOnOff = () => {
    toggleStreaming("video");
  };
  const handleAudioOnOff = () => {
    toggleStreaming("audio");
  };
  const handleScreenShare = () => {
    toggleScreenShare();
  };

  return (
    <div className="info">
      <div className="info_header">
        <input id="spaceNumber" name="spaceNumber" ref={addressInput} />

        <InfoButton
          buttonId={"create"}
          onClick={handleCreate}
          text={"Create"}
        />
        <InfoButton
          buttonId={"join"}
          onClick={() => handleJoin(addressInput.current.value)}
          text={"Join"}
        />
        <InfoButton buttonId={"leave"} onClick={handleLeave} text={"Leave"} />
        <InfoButton
          buttonId={"video-onoff"}
          onClick={handleVideoOnOff}
          text={"Video"}
        />
        <InfoButton
          buttonId={"audio-onoff"}
          onClick={handleAudioOnOff}
          text={"Audio"}
        />
        <InfoButton
          buttonId={"screen-share"}
          onClick={handleScreenShare}
          text={"Screen Share"}
        />
      </div>
      {props.isQRCode === true ? props.generateQR() : null}
      <label
        id="spaceAddress"
        className="spaceAddress"
        ref={spaceAddressText}
      ></label>
      <label id="spaceInfo" className="spaceInfo"></label>
      <textarea id="userInfo" className="userInfo" readOnly></textarea>
    </div>
  );
}

export default Info;
