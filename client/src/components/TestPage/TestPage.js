import React, { useEffect, useRef, useState } from "react";
import styles from "./TestPage.module.css";
import Stack from "@mui/material/Stack";
import { Button, TextField, Divider } from "@mui/material";
import QRCode from "qrcode.react"
import io from 'socket.io-client'
import $ from 'jquery'

import RoomInfo from "../RoomInfo/RoomInfo";
import { TimelineDataSeries, TimelineGraphView } from "./graph";
// const socket = io.connect(`http://localhost:5500/` || 'https://localhost:5600/' || 'https://webrtc.zinnotech.com')

const STATE_INIT = 0;
const STATE_JOINED = 1;
const STATE_LEFT = 2;

function TestPage(props) {

  // space object
  //  let space = {};
  const space = useRef({})
  // const isQRCode = useRef(false)
  const socket = useRef(io(`http://localhost:5500/` || 'https://localhost:5600/' || 'https://webrtc.zinnotech.com'))
  const state = useRef(STATE_INIT)
  const peerConnections = useRef({})
  
  const [isQRCode, setIsQRCode] = useState(false)
  const [fileName, setFileName] = useState("선택된 파일 없음");
  
  // const [state, setState] = useState(STATE_INIT)
  // const [space, setCurrentSpace] = useState({})

  
  const appendScript = (scriptToAppend) => {
    const script = document.createElement("script");
    script.type = 'text/javascript'
    script.src = scriptToAppend;
    // script.async = true;
    document.body.appendChild(script);
  };

  useEffect(()=>{
    let autoJoinAddress = extractUrlParameter('address');
    if (autoJoinAddress) {

      //auto join
      $('#spaceNumber').val(autoJoinAddress);
      joinSpace(autoJoinAddress);
      // setIsQRCode(true)
    }

  },[])

  useEffect(()=>{
    initButtons(state.current);
  },[])



  useEffect(() => {
    appendScript("/lib/adapter.js");
  },[]);


  
  //socket
  // let socket = io(`http://localhost:5500/` || 'https://localhost:5600/' || 'https://webrtc.zinnotech.com');


// constants
const USER_INIT = 0;
const USER_HOST = 1;
const USER_GUEST = 2;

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
let remoteStreams = {};
// let peerConnections.current = {};
let dataChannels = {};
let files;
let isScreenshare = false;

// address
let url;
let qrCode = null;

// graph
let bitrateSeries;
let bitrateGraph;
let headerrateSeries;
let packetSeries;
let packetGraph;
let lastResult;

// video
let localVideo = document.querySelector('video#localVideo');
let remoteVideo1 = document.querySelector('video#remoteVideo1');
let remoteVideo2 = document.querySelector('video#remoteVideo2');
let remoteVideo3 = document.querySelector('video#remoteVideo3');

//chat
const messageList = document.querySelector('.chat-messages');

url = window.location.href;


/*********************************************
 * CUSTOM FUNCTION
 *********************************************/
function makeUrlParams(option) {
  let password = '';
  if(space.current.password) {
    password = `&pass=${space.current.password}`;
  }

  if(!option || option.length == 0) {
    option = ``;
  }

  return `?address=${space.current.address}${password}&audio=${true}&video=${true}&autostart=true${option}`;
}

function makeUrl() {
  return window.location.protocol + '//' + window.location.host + window.location.pathname + makeUrlParams();
}

function extractUrlParameter(name) {
  name = name.replace(/[\[\]]/g, '\\$&');
  let regex = new RegExp('[?&]' + name + '(=([^&#]*)|&|#|$)'), results = regex.exec(url);
  if (!results)
      return null;
  if (!results[2])
      return '';
  return decodeURIComponent(results[2].replace(/\+/g, ' '));
}

function generateQR() {
  let params = makeUrlParams('&type=REMOTE');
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
  // qrCode.clear();
  setIsQRCode(false)
  // $('#qrcode').html('');
}

function toggleStreaming(type) {
  console.log(space.current.self,'seeeellfff',space)
  let video = document.getElementById(`vid_${space.current.self}`);
  if(video) {
    video.srcObject.getTracks().forEach(track=>{
      if (track.kind == type) {
        track.enabled = !track.enabled

        displayStatus(`${type} is ${track.enabled ? 'enabled': 'disabled'}`);
      }
    })
  }
}

async function toggleScreenShare() {
  let video = document.getElementById(`vid_${space.current.self}`);
  let stream;

  if(isScreenshare) {
    const cameras = await getConnectedDevices('videoinput');
    stream = await openCamera(cameras[0].deviceId);
  } else {
    stream = await openScreen();
  }

  if (stream && video) {
    isScreenshare = !isScreenshare;

    let videoTrack = stream.getVideoTracks()[0];

    let pcs = Object.keys(peerConnections.current);
    //request to update peer's video track
    pcs.forEach(id=>{
      let pc = peerConnections.current[id];
      var sender = pc.getSenders().find(function(s) {
        return s.track.kind == videoTrack.kind;
      });
      console.log('found sender:', sender);
      sender.replaceTrack(videoTrack);
    })

    //update my video track
    video.srcObject = stream;
  }
  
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
  updateLayout();
}

function removeVideoElement(id) {
  if ($('#remoteVideo_' + id).length > 0){
    document.getElementById('videos').removeChild(document.getElementById('remoteVideo_' + id));
    updateLayout();
  }
}

function makeLabel(label) {
  var vidLabel = document.createElement('div');
  vidLabel.appendChild(document.createTextNode(label));
  vidLabel.setAttribute('class', 'videoLabel');
  return vidLabel;
}

function updateLayout() {
  console.log('_________ ______>')
  console.log('updating layout');
  // update CSS grid based on number of diplayed videos
  var rowHeight = '98vh';
  var colWidth = '98vw';

  var numVideos = Object.keys(peerConnections.current).length + 1; // add one to include local video

  if (numVideos > 1 && numVideos <= 4) { // 2x2 grid
    rowHeight = '48vh';
    colWidth = '48vw';
  } else if (numVideos > 4) { // 3x3 grid
    rowHeight = '32vh';
    colWidth = '32vw';
  }

  document.documentElement.style.setProperty(`--rowHeight`, rowHeight);
  document.documentElement.style.setProperty(`--colWidth`, colWidth);
}

function createGraph() {
  if(!TrafficGraph.getGraphInterval()) {
    displayStatus('create graph for bandwidth');

    //set graph : only display first user's bitrate
    TrafficGraph.doInterval(peerConnections.current[Object.keys(peerConnections.current)[0]]);

    bitrateSeries = new TimelineDataSeries();
    bitrateGraph = new TimelineGraphView('bitrateGraph', 'bitrateCanvas');
    bitrateGraph.updateEndDate();

    headerrateSeries = new TimelineDataSeries();
    headerrateSeries.setColor('green');

    packetSeries = new TimelineDataSeries();
    packetGraph = new TimelineGraphView('packetGraph', 'packetCanvas');
    packetGraph.updateEndDate();
  }
}

function clearSpaceAddress() {
  $('#spaceAddress').html('');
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
}

  //apply button status
  totalButtons.map((button) => {
    if (enables.indexOf(button) == -1) {
      $(`#${button}`).prop('disabled', true);
    } else {
      $(`#${button}`).prop('disabled', false);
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

async function getConnectedDevices(type) {
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices.filter(device => device.kind === type)
}

// Open camera with at least minWidth and minHeight capabilities
async function openCamera(cameraId, minWidth, minHeight, maxFrame) {
  const constraints = {
      'audio': true,
      'video': {
          'deviceId': cameraId,
          'width': {'min': minWidth},
          'height': {'min': minHeight},
          'frameRate': {'min': maxFrame},
          }
      }

  return await navigator.mediaDevices.getUserMedia(constraints);
}

async function openScreen() { 
  try {
    return await navigator.mediaDevices.getDisplayMedia({video: true});
  } catch (e) {
    displayStatus('(ERROR)' + e.message);
  }
  
}

async function getLocalStream() {
  const cameras = await getConnectedDevices('videoinput');

  if (cameras && cameras.length > 0) {
      const stream = await openCamera(cameras[0].deviceId);
      displayStatus('local stream loaded');
      return stream;
  } else {
    return null;
  }
}

async function registerLocalStream() {
  try {
    if (localStream == null) {
      // get local stream
      localStream = await getLocalStream();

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
      console.log(localStream,'localStreamm')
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
  if(space.current.self != targetUser && !dataChannels[targetUser]) {
    try {
      displayStatus(`data channel created with user : ${targetUser}`);

      dataChannels[targetUser] = peerConnections.current[targetUser].createDataChannel('message');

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
  dataChannels[id].onopen = event => onChannelStateChange(event, id);
  dataChannels[id].onclose = event =>  onChannelStateChange(event, id);
  dataChannels[id].onmessage = event =>  onChannelMessageReceive(event, id);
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

async function joinSpace(address) {
  // setIsQRCode(true)

  // get local stream
  await registerLocalStream();

  if (!address) {
    socket.current.emit('join');
  } else {

    socket.current.emit('join', {address});
  }
}

function displaySpaceAddress() {
  let spaceAddressString = '';

  spaceAddressString = makeUrl();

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

  

  $('#spaceInfo').html(spaceInfoString);
  $('#userInfo').text(usersInfoString);
}

function updateSpace(address, userID, state) {
  if (!space.current.users) {
    space.current['users'] = [];
  }

  space.current.address = address;

  if (state == STATE_JOINED) {
    console.log('joined')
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
    console.log('initialzing')
    space.current['users'] = [];
    space.current['host'] = null;
    space.current.address = null;
  }
}

function updateUserStatus(status) {
  space.current.users = status;
}

function displayStatus(message) {
  if (message) {
    let now = new Date()
    let timeString = now.toLocaleTimeString();
    let currentText = $('#status').val();

    let newMessage = timeString + ' ' + message + '\n';
    
    $('#status').text(newMessage + currentText);

    console.log(newMessage);
  }
}

function addMessage(message, userID, self) {
  // let messages = messageList.getElementsByClassName('list-group-item');
  let messages = document.getElementsByClassName('list-group-item');
  
  // Check for any messages that need to be removed
  let messageCount = messages.length;
  for (let i = 0; i < messageCount; i++) {
    let msg = messages[i];

    if (msg.dataset.remove === 'true') {
      document.querySelector('.chat-messages').removeChild(msg);
    }
  };

  let newMessage = document.createElement('li');
  newMessage.classList.add('list-group-item');

  if (self) {
    newMessage.classList.add('self');
    // newMessage.innerHTML = '<span class='badge'>You</span><p>' + message + '</p>';
  } else {
    // newMessage.innerHTML = '<span class='badge'>' + userID + '</span><p>' + message + '</p>'
  }

  newMessage.innerHTML = '<span class="badge">' + userID + '</span><p>' + message + '</p>'

  document.querySelector('.chat-messages').appendChild(newMessage);
};

function validateUserName() {
  let userName = $('#userName').val()

  // check user name
  if (userName.length == 0) {
    userName = 'unknown'
  }

  return userName
}

function isUUID(uuid) {
  let s = '' + uuid;

  s = s.match('^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$');
  if (s === null) {
    return false;
  }
  return true;
}


async function loadSelectedFiles(fileList) {
  let totalFiles = fileList.count;
  let successCount = 0;

  for (const file of fileList) {
    // Not supported in Safari for iOS.
    const name = file.name ? file.name : 'NOT SUPPORTED';
    // Not supported in Firefox for Android or Opera for Android.
    const type = file.type ? file.type : 'NOT SUPPORTED';
    // Unknown cross-browser support.
    const size = file.size ? file.size : 'NOT SUPPORTED';
    // displayStatus({file, name, type, size});

    displayStatus(`reading file : ${file.name} ${file.type} ${file.size}`);

    //read file
    try {
      let loadedFile = await readFile(file);
      files.push(loadedFile);

      successCount++;
    } catch (error) {
      displayStatus('(ERROR)' + error.message);
    }
  }

  displayStatus(`${successCount} files are loaded out of ${totalFiles}`);

  if (totalFiles == successCount) {
    return true;
  } else {
    return false;
  }
}


function readFile(file) {
  const reader = new FileReader();

  return new Promise((resolve, reject)=>{
    reader.onerror = () => {
      reader.abort();
      reject('file load error');
    };

    reader.onload = () => {
      resolve(reader.result);
    };

    reader.onprogress = (event) => {
      if (event.loaded && event.total) {
        const percent = (event.loaded / event.total) * 100;
        // displayStatus(`Progress: ${Math.round(percent)}`);
        displayStatus(`Progress: ${Math.round(percent)}`);
      }
    }

    reader.readAsDataURL(file);
  });
}

function readFile(file) {
  const reader = new FileReader();

  reader.addEventListener('progress', (event) => {
    if (event.loaded && event.total) {
      const percent = (event.loaded / event.total) * 100;
      // displayStatus(`Progress: ${Math.round(percent)}`);
      displayStatus(`Progress: ${Math.round(percent)}`);
    }

    reader.addEventListener('load', (event) => {
      displayStatus(`file load completed`);

      files.push(reader.result)
    });

    reader.addEventListener('error', (event) => {
      displayStatus(`file load error`);
    });
  });
  reader.readAsDataURL(file);
}

function sendFile(file) {
  // Split data channel message in chunks of this byte length.
  let CHUNK_LEN = 64000;
  let len = file.data.byteLength,
    n = len / CHUNK_LEN | 0;
  let channelIDs = Object.keys(dataChannels);

  displayStatus('Sending a total of ' + len + ' byte(s)');
  for (let i=0; i<channelIDs.length; i++) {
    let id = channelIDs[i];

    dataChannels[id].send(len);
  
    // split the photo and send in chunks of about 64KB
    for (let i = 0; i < n; i++) {
      let start = i * CHUNK_LEN,
        end = (i + 1) * CHUNK_LEN;
      displayStatus(start + ' - ' + (end - 1));
      dataChannels[id].send(file.data.subarray(start, end));
    }
  
    // send the reminder, if any
    if (len % CHUNK_LEN) {
      displayStatus('last ' + len % CHUNK_LEN + ' byte(s)');
      dataChannels[id].send(file.data.subarray(n * CHUNK_LEN));
    }

    displayStatus(`file sent to user : ${id}`);
  }
}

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

/*********************************************
* USER EVENT
*********************************************/


const handleCreate = () => {
  joinSpace()
  // setIsQRCode(true)
}

const handleJoin = (addressInput) =>{
  let spaceAddress = addressInput
  // setIsQRCode(true)

    //check uuid, user can only join space with uuid
    if (spaceAddress.length == 0) {
      alert('Please type a space id')
    } else {
      joinSpace(spaceAddress);
    }
}

const handleLeave = () => {

  socket.current.emit('leave', space.current.address, space.current.self);
  // state = STATE_INIT;
  state.current = STATE_INIT

  disconnect(space.current.self);
  updateSpace(space.current.address, space.current.self, state.current);
  displaySpaceInfo();
  // clearQR();
  displayStatus(`${space.current.self} left space`);

  // state = STATE_INIT;
  state.current = STATE_INIT

  initButtons(state.current);
  displayStatus(`buttons are initialized`);
}


const handleVideoOnOff = () => {
  toggleStreaming('video');
}
const handleAudioOnOff = () => {
  toggleStreaming('audio');
}
const handleScreenShare = () => {
  toggleScreenShare();
}

const handleSendMessage = () => {
  let message = $('#sendingMessage').val();
  let length = message.length;

  let channelIDs = Object.keys(dataChannels);

  if (channelIDs.length == 0) {
    displayStatus('Connection has not been initiated. Get two peers in the same space first');
    return;
  }

  if (length > 0) {
    let data = JSON.stringify({
      message,
      userID:space.current.self
    })

    for (let i=0; i<channelIDs.length; i++) {
      let id = channelIDs[i];
      dataChannels[id].send(data);
    }
    
    addMessage(message, space.current.self, true);

    $('#sendingMessage').val('');
  }
}


const handleFile = (event) => {
  const fileList = event.target.files;

    //init files
  files = [];

  if(loadSelectedFiles(fileList)) {
    // activate send file button
  }
}

// $('#fileSelector').change((event) => {
//   const fileList = event.target.files;

//   //init files
//   files = [];

//   if(loadSelectedFiles(fileList)) {
//     // activate send file button
//   }
// });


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
  // state = STATE_JOINED
 state.current = STATE_JOINED
  // update UI
  updateSpace(address, userID, state.current);
  initButtons(state.current);
  displaySpaceAddress();
  displaySpaceInfo();
  generateQR();
  // setIsQRCode(true)
  //mark self id
  space.current.self = userID;
  console.log(space.current.self, "self",space)
  displayStatus(`${userID} joined space`);
  //request to room readiness
  socket.current.emit('check_ready', {address});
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

  // state = STATE_LEFT;
  // setState(STATE_LEFT)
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
  createGraph();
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
    console.log(peerConnections.current,"pcccc", from)
    peerConnections.current[from].setRemoteDescription(new RTCSessionDescription(sdp));
    displayStatus(`set remote description with user : ${from}`);

    // join data channel
    peerConnections.current[from].ondatachannel = function (event) {
      displayStatus(`join data channel with user : ${from}`);
      dataChannels[from] = event.channel;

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
    let dcIDs = Object.keys(dataChannels);
    for (let i=0; i<dcIDs.length; i++) {
      dataChannels[dcIDs[i]].close();
      dataChannels[dcIDs[i]] = null;
    }
    dataChannels = {};
    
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
  if(dataChannels[id]) {
    const readyState = dataChannels[id].readyState;
    displayStatus('Send channel state is: ' + readyState);
    if (readyState === 'open') {
      displayStatus(`Channel opened with user : ${id}`);
      // do enable buttons if needed
    } else {
      displayStatus(`Channel closed with user : ${id}`);
      // do disable buttons if needed
      dataChannels[id].close();
      delete dataChannels[id];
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



  var TrafficGraph = (function() {
    let graphInterval;
  
    function updateBandwidthRestriction(sdp, bandwidth) {
      let modifier = 'AS';
      // if ( adapter.browserDetails.browser === 'firefox' ) {
      //   bandwidth = (bandwidth >>> 0) * 1000;
      //   modifier = 'TIAS';
      // }
      if (sdp.indexOf('b=' + modifier + ':') === -1) {
        // insert b= after c= line.
        sdp = sdp.replace(/c=IN (.*)\r\n/, 'c=IN $1\r\nb=' + modifier + ':' + bandwidth + '\r\n');
      } else {
        sdp = sdp.replace(new RegExp('b=' + modifier + ':.*\r\n'), 'b=' + modifier + ':' + bandwidth + '\r\n');
      }
      return sdp;
    }
    
    function removeBandwidthRestriction(sdp) {
      return sdp.replace(/b=AS:.*\r\n/, '').replace(/b=TIAS:.*\r\n/, '');
    }
    
    // Return a number between 0 and maxValue based on the input number,
    // so that the output changes smoothly up and down.
    function triangle(number, maxValue) {
      const modulus = (maxValue + 1) * 2;
      return Math.abs(number % modulus - maxValue);
    }
    
    function syntheticVideoStream({width = 640, height = 480, signal} = {}) {
      const canvas = Object.assign(
          document.createElement('canvas'), {width, height}
      );
      const ctx = canvas.getContext('2d');
      const stream = canvas.captureStream();
    
      let count = 0;
      setInterval(() => {
        // Use relatively-prime multipliers to get a color roll
        const r = triangle(count*2, 255);
        const g = triangle(count*3, 255);
        const b = triangle(count*5, 255);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        count += 1;
        const boxSize=80;
        ctx.fillRect(0, 0, width, height);
        // Add some bouncing boxes in contrast color to add a little more noise.
        const rContrast = (r + 128)%256;
        const gContrast = (g + 128)%256;
        const bContrast = (b + 128)%256;
        ctx.fillStyle = `rgb(${rContrast}, ${gContrast}, ${bContrast})`;
        const xpos = triangle(count*5, width - boxSize);
        const ypos = triangle(count*7, height - boxSize);
        ctx.fillRect(xpos, ypos, boxSize, boxSize);
        const xpos2 = triangle(count*11, width - boxSize);
        const ypos2 = triangle(count*13, height - boxSize);
        ctx.fillRect(xpos2, ypos2, boxSize, boxSize);
        // If signal is set (0-255), add a constant-color box of that luminance to
        // the video frame at coordinates 20 to 60 in both X and Y direction.
        // (big enough to avoid color bleed from surrounding video in some codecs,
        // for more stable tests).
        if (signal != undefined) {
          ctx.fillStyle = `rgb(${signal}, ${signal}, ${signal})`;
          ctx.fillRect(20, 20, 40, 40);
        }
      }, 100);
      return stream;
    }
  
    function doInterval(pc) {
      // query getStats every second
      graphInterval = setInterval(() => {
        if (!pc) {
          return;
        }
        const sender = pc.getSenders()[0];
        if (!sender) {
          return;
        }
        sender.getStats().then(res => {
          res.forEach(report => {
            let bytes;
            let headerBytes;
            let packets;
            if (report.type === 'outbound-rtp') {
              if (report.isRemote) {
                return;
              }
              const now = report.timestamp;
              bytes = report.bytesSent;
              headerBytes = report.headerBytesSent;
  
              packets = report.packetsSent;
              if (lastResult && lastResult.has(report.id)) {
                // calculate bitrate
                const bitrate = 8 * (bytes - lastResult.get(report.id).bytesSent) /
                  (now - lastResult.get(report.id).timestamp);
                const headerrate = 8 * (headerBytes - lastResult.get(report.id).headerBytesSent) /
                  (now - lastResult.get(report.id).timestamp);
  
                // append to chart
                bitrateSeries.addPoint(now, bitrate);
                headerrateSeries.addPoint(now, headerrate);
                bitrateGraph.setDataSeries([bitrateSeries, headerrateSeries]);
                bitrateGraph.updateEndDate();
  
                // calculate number of packets and append to chart
                packetSeries.addPoint(now, packets -
                  lastResult.get(report.id).packetsSent);
                packetGraph.setDataSeries([packetSeries]);
                packetGraph.updateEndDate();
              }
            }
          });
          lastResult = res;
        });
      }, 1000);
    };
  
    function getGraphInterval() {
      return graphInterval;
    }
  
    return {
      getGraphInterval,
      doInterval,
      syntheticVideoStream,
      removeBandwidthRestriction,
      updateBandwidthRestriction
    }
  })();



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
        <RoomInfo 
        handleCreate={handleCreate} 
        handleJoin={handleJoin}
        handleVideoOnOff={handleVideoOnOff}
        handleAudioOnOff={handleAudioOnOff}
        handleScreenShare={handleScreenShare}
        handleLeave={handleLeave}
        isQRCode={isQRCode}
        generateQR={generateQR}
        />

        <div className="chat">
          <ul className="chat-messages list-group chat-body">
            <li className="list-group-item" data-remove="true">
              No chat messages available
            </li>
          </ul>
          <div 
          // onSubmit={(e)=>{
          //     e.preventDefault()}} 
          className="chat-input">
            <TextField
              id="sendingMessage"
              name="sendingMessage"
              variant="outlined"
              label="Message"
              size="small"
              fullWidth
            ></TextField>
            <Button  onClick={handleSendMessage}type="submit" id="send">Send</Button>
          </div>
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
                handleFile(e)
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

