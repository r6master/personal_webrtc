import React, { useRef } from "react";


function RoomInfo(props) {
  const addressInput = useRef();
  console.log(props.isQRCode,"qqqrrr")
  return (
    <div className="info">
      <div className="info-header">
      <input id="spaceNumber" name="spaceNumber" ref={addressInput}/>

          <button id="create" onClick={props.handleCreate}>Create</button>
          <button id="join" onClick={()=>props.handleJoin(addressInput.current.value)}>Join</button>
          <button id="leave" onClick={props.handleLeave}>Leave</button>
          <button id="video-onoff" onClick={props.handleVideoOnOff}>Video</button>
          <button id="audio-onoff" onClick={props.handleAudioOnOff}>Audio</button>
          <button id="screen-share" onClick={props.handleScreenShare}>Screen Share</button>
      </div>
      <div id="qrcode"></div>
      {props.isQRCode ===true ? props.generateQR() : null}
      <label id="spaceAddress"></label>
      <label id="spaceInfo"></label>
      <textarea id="userInfo" readOnly></textarea>
    </div>
  );
}

export default RoomInfo;

