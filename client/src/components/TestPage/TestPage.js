import React, { useEffect, useState } from "react";
import styles from "./TestPage.module.css";
import Stack from "@mui/material/Stack";
import { Button, TextField, Divider } from "@mui/material";
// import {
//   chatBody,
//   message,
//   spaceButton,
//   spaceInput,
//   userInfoStack,
//   videoGrid,
// } from "./TestPageStyle";

import RoomInfo from "../RoomInfo/RoomInfo";

function TestPage(props) {
  const [fileName, setFileName] = useState("선택된 파일 없음");

  const appendScript = (scriptToAppend) => {
    const script = document.createElement("script");
    script.type = 'text/javascript'
    script.src = scriptToAppend;
    // script.async = true;
    document.body.appendChild(script);
  };

  useEffect(() => {

    appendScript(`http://localhost:5500/socket.io/socket.io.js` ||`https://localhost:5600/socket.io/socket.io.js` || 'https://webrtc.zinnotech.com')
    // appendScript("https://cdn.socket.io/4.4.0/socket.io.min.js");
    appendScript("/lib/jquery.js");
    appendScript("/lib/graph.js");
    appendScript("/lib/adapter.js");
    appendScript("/lib/qrcode.min.js");
    appendScript("/javascript/graph.js");
    appendScript("/javascript/main.js");
  });

  return (
    <main className={`${styles.MainLayout} main_container`}>
      <Stack className="child_left" divider={<Divider />}>
        <div className="videos" id="videos"></div>
        <section className="graph">
          <div id="bitrateGraph">
            <div>Bitrate</div>
            <canvas id="bitrateCanvas"></canvas>
          </div>
          <div id="packetGraph">
            <div>Packets sent per second</div>
            <canvas id="packetCanvas"></canvas>
          </div>
        </section>
        <section className={styles.Log}>
          <textarea id="status" className={styles.LogText} readOnly></textarea>
        </section>
      </Stack>
      <Stack className="child_right" divider={<Divider />}>
        <RoomInfo />

        <div className="chat">
          <ul className="chat-messages list-group chat-body">
            <li className="list-group-item" data-remove="true">
              No chat messages available
            </li>
          </ul>
          <form onSubmit={(e)=>{
              e.preventDefault()
          }} className="chat-input">
            <TextField
              id="sendingMessage"
              name="sendingMessage"
              variant="outlined"
              label="Message"
              size="small"
              fullWidth
            ></TextField>
            <Button type="submit" id="send">Send</Button>
          </form>
        </div>

        <section className={`${styles.Etc} file`}>
          <label htmlFor="fileSelector" className={styles.FileLabel}>
            <input
              style={{ display: "none" }}
              type="file"
              accept=".jpg, .jpeg, .png, .pdf, .mov, .avi"
              id="fileSelector"
              name="file-input"
              onChange={(e) => {
                console.log(e.target.files);
                setFileName(e.target.files[0].name);
              }}
            />
            <Button variant="outlined" component="span" id="snedFile">
              Choose File
            </Button>
            <div>{fileName}</div>
          </label>
          <Button variant="outlined">Send File</Button>
        </section>
      </Stack>
    </main>
  );
}

export default TestPage;

