// import React from "react"
// import './TestPage.css'

// const TestPage = () => {
//     return(
//         <div className="main_container">
//         <div className="child_left">
//           <div className="video">
//             <video id="localVideo" autoPlay mute playsInline></video>
//             <video id="remoteVideo" autoPlay mute playsInline></video>
//           </div>
//           <div className="graph">
//             <div id="bitrateGraph">
//               <div>Bitrate</div>
//               <canvas id="bitrateCanvas"></canvas>
//             </div>
//             <div id="packetGraph">
//               <div>Packets sent per second</div>
//               <canvas id="packetCanvas"></canvas>
//             </div>
//           </div>  
//           <textarea className="log log-message" id="status" ></textarea>
//         </div>
//         <div className="child_right">
//           <h3>WebRTC Video Call</h3>
//           <div className="info">
//             <div>
//               <input id="spaceNumber" name="spaceNumber"/>
//               <button id="create">Create</button>
//               <button id="join">Join</button>
//               <button id="leave">Leave</button>
//               <button id="dc">DC</button>
//             </div>
//             <div id="qrcode"></div>
//             <label id="spaceAddress"></label>
//             <label id="spaceInfo"></label>
//           </div>
//           <div className="chat">
//             <ul className="chat-messages list-group">
//               <li className="list-group-item" data-remove="true">No chat messages available</li>
//             </ul>
//             <div className="chat-input">
//               <input id="sendingMessage" name="sendingMessage"/>
//               <button id="send">Send</button>
//             </div>
//           </div>
//           <div className="file">
//             <input type="file" id="fileSelector" accept=".jpg, .jpeg, .png, .pdf, .mov, .avi"/>
//             <button id="sendFile">Send File</button>
//           </div>
//         </div>
//       </div>
//     )
// }

// export default TestPage