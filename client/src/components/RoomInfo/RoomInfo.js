import { Button, IconButton, Stack, TextField, Tooltip } from "@mui/material";
import styles from "./RoomInfo.module.css";
import React from "react";

import VideocamIcon from "@mui/icons-material/Videocam";
import MicIcon from "@mui/icons-material/Mic";
import ScreenShareIcon from "@mui/icons-material/ScreenShare";

function RoomInfo(props) {
  return (
    <div className="info">
      <div className="info-header">
      <input id="spaceNumber" name="spaceNumber"/>
          <button id="create">Create</button>
          <button id="join">Join</button>
          <button id="leave">Leave</button>
          <button id="video-onoff">Video</button>
          <button id="audio-onoff">Audio</button>
          <button id="screen-share">Screen Share</button>

        {/* <input id="spaceNumber" name="spaceNumber" />
        <Button variant="outlined" size="small" id="create">
          Create
        </Button>
        <Button variant="outlined" size="small" id="join">
          Join
        </Button>
        <Button variant="outlined" size="small" id="leave" >
          Leave
        </Button>
        <Tooltip arrow enterDelay={500} leaveDelay={100} title="Video on/off" placement="bottom-start">
          <IconButton arial-label="video-onoff" size="small" id="video-onoff" >
            <VideocamIcon fontSize="medium" />
          </IconButton>
        </Tooltip>
        <button id="video-onoff">video</button>
        <Tooltip arrow enterDelay={500} leaveDelay={100} title="Audio on/off" placement="bottom">
          <IconButton arial-label="audio-onoff" size="small" id="audio-onoff">
            <MicIcon fontSize="medium" />
          </IconButton>
        </Tooltip>
        <Tooltip arrow enterDelay={500} leaveDelay={100} title="Sreen Share" placement="bottom-end">
          <IconButton arial-label="screen-share" size="small" id="screen-share">
            <ScreenShareIcon fontSize="medium" />
          </IconButton>
        </Tooltip> */}
      </div>
      <div id="qrcode"></div>
      <label id="spaceAddress"></label>
      <label id="spaceInfo"></label>
      <textarea id="userInfo" readOnly></textarea>
    </div>
  );
}

export default RoomInfo;

