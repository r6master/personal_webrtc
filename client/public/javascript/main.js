'use strict';
//socket
// import { io } from "socket.io-client";

let socket = io(`http://localhost:5500/` || 'https://localhost:5600/' || 'https://webrtc.zinnotech.com');
// let socket = io('/');
// constants
const USER_INIT = 0;
const USER_HOST = 1;
const USER_GUEST = 2;

const STATE_INIT = 0;
const STATE_JOINED = 1;
const STATE_LEFT = 2;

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
let peerConnections = {};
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

// space object
let space = {};
/*
space: {
  address,
  users:[
    {
      id,
      socketID,
      statusPc,
      statusIce,
      statusConnection
    }
  ],
  self
}
*/

// state
let state = STATE_INIT;

// video
let localVideo = document.querySelector('video#localVideo');
let remoteVideo1 = document.querySelector('video#remoteVideo1');
let remoteVideo2 = document.querySelector('video#remoteVideo2');
let remoteVideo3 = document.querySelector('video#remoteVideo3');

//chat
const messageList = document.querySelector('.chat-messages');

// Let's do this
// setUserInfo(USER_INIT, null);

// init buttons
initButtons(state);

url = window.location.href;

//check url params
let autoJoinAddress = extractUrlParameter('address');
if (autoJoinAddress) {
  //auto join

  $('#spaceNumber').val(autoJoinAddress);
  
  joinSpace(autoJoinAddress);
}

/*********************************************
 * CUSTOM FUNCTION
 *********************************************/
function makeUrlParams(option) {
  let password = '';
  if(space.password) {
    password = `&pass=${space.password}`;
  }

  if(!option || option.length == 0) {
    option = ``;
  }

  return `?address=${space.address}${password}&audio=${true}&video=${true}&autostart=true${option}`;
}

function makeUrl() {
  return location.protocol + '//' + location.host + location.pathname + makeUrlParams();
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
    let qrcodeContainer = document.getElementById('qrcode');
    qrcodeContainer.innerHTML = '';
    qrCode = new QRCode(qrcodeContainer, {
      text: info,
      width: 128,
      height: 128,
      colorDark: '#5868bf',
      colorLight: '#ffffff',
      correctLevel: QRCode.CorrectLevel.H
    });
  } else {
    alert('QR generate error');
  }
}

function clearQR() {
  qrCode.clear();
  $('#qrcode').html('');
}

function toggleStreaming(type) {
  let video = document.getElementById(`vid_${space.self}`);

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
  let video = document.getElementById(`vid_${space.self}`);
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

    let pcs = Object.keys(peerConnections);
    //request to update peer's video track
    pcs.forEach(id=>{
      let pc = peerConnections[id];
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
  let targetID = id || socket.id;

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

  var numVideos = Object.keys(peerConnections).length + 1; // add one to include local video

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
    TrafficGraph.doInterval(peerConnections[Object.keys(peerConnections)[0]]);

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

function initButtons() {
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
  let address = space.address;
  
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
  socket.emit('status', {address, userID, type, status});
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
    if(space.self != targetUser && !peerConnections[targetUser]) {
      //create peer connection
      peerConnections[targetUser] = new RTCPeerConnection(iceServers);

      //update status
      sendUserStatus(targetUser, 'pc', peerConnections[targetUser].signalingState || peerConnections[targetUser].readyState);
      sendUserStatus(targetUser, 'ice', peerConnections[targetUser].iceConnectionState);
  
      // add event handlers
      peerConnections[targetUser].onicecandidate = event => onIceCandidate(event, targetUser);
      peerConnections[targetUser].ontrack = async(event) => onRemoteStreamReceived(event, targetUser);
      
      localStream.getTracks().forEach(track => peerConnections[targetUser].addTrack(track, localStream));
      peerConnections[targetUser].onsignalingstatechange = event => onSignalStateChange(event, targetUser);
      peerConnections[targetUser].onconnectionstatechange = event => onConnectionStateChange(event, targetUser);
      peerConnections[targetUser].oniceconnectionstatechange = event => onIceStateChange(event, targetUser);
      
      displayStatus(`peer connection created with user : ${targetUser}`);
    }
  } catch (e) {
    displayStatus('(ERROR)' + e.message);
  }
}

function createDataChannel(targetUser) {
  //check existance
  if(space.self != targetUser && !dataChannels[targetUser]) {
    try {
      displayStatus(`data channel created with user : ${targetUser}`);

      dataChannels[targetUser] = peerConnections[targetUser].createDataChannel('message');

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

    peerConnections[from].addIceCandidate(iceCandidate);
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
  
  if(space.self != to) {
    peerConnections[to].createOffer(offerOptions)
    .then(sessionDescription => {
      displayStatus('set local description');
      peerConnections[to].setLocalDescription(sessionDescription);
      displayStatus(`offer sent to user : ${to}`);
      socket.emit('offer', {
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

    peerConnections[to].createAnswer()
      .then(sessionDescription => {
        displayStatus('set local description')
        peerConnections[to].setLocalDescription(sessionDescription);
        displayStatus(`answer sent to user : ${to}`)
        socket.emit('answer', {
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
  // get local stream
  await registerLocalStream();

  if (!address) {
    socket.emit('join');
  } else {
    socket.emit('join', {address});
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

  userCount = space.users.length ?? 0;

  // space info
  if (!space.address) {
    spaceInfoString = 'Space is not creted yet <br/>';
  } else {
    spaceInfoString = `${space.address} (${userCount} users)`
  }

  space.users.map(user=>{
    usersInfoString += user.id;
    if (user.id == space.host) {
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

function updateSpace(address, userID) {
  if (!space.users) {
    space['users'] = [];
  }

  space.address = address;

  if (state == STATE_JOINED) {
    let user = {};
    user.id = userID;
    user.statusPc = null;
    user.statusIce = null;
    user.statusConnection = null;

    space.users.push(user);
  } else if (state == STATE_LEFT) {
    space.users = space.users.filter(user=>user.id != userID);

    if (space.users.length == 0) {
      space.host = null;
    }
  } else if (state == STATE_INIT) {
    space['users'] = [];
    space['host'] = null;
    space.address = null;
  }
}

function updateUserStatus(status) {
  space.users = status;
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
  let messages = messageList.getElementsByClassName('list-group-item');
  
  // Check for any messages that need to be removed
  let messageCount = messages.length;
  for (let i = 0; i < messageCount; i++) {
    let msg = messages[i];

    if (msg.dataset.remove === 'true') {
      messageList.removeChild(msg);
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

  messageList.appendChild(newMessage);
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
  for (let i=0; i<channelID.length; i++) {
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
$('#create').click(() => {
  joinSpace();
});

$('#join').click(() => {
  let spaceAddress = $('#spaceNumber').val()

  //check uuid, user can only join space with uuid
  if (spaceAddress.length == 0) {
    alert('Please type a space id')
  } else {
    joinSpace(spaceAddress);
  }
});

$('#leave').click(() => {
  socket.emit('leave', space.address, space.self);

  state = STATE_INIT;

  disconnect(space.self);
  updateSpace(space.address, space.self, state);
  displaySpaceInfo();
  clearQR();
  displayStatus(`${space.self} left space`);

  state = STATE_INIT;
  initButtons(state);
  displayStatus(`buttons are initialized`);
});

$('#video-onoff').click(() => {
  toggleStreaming('video');
});

$('#audio-onoff').click(() => {
  toggleStreaming('audio');
});

$('#screen-share').click(() => {
  toggleScreenShare();
});

$('#send').click(() => {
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
      userID:space.self
    })

    for (let i=0; i<channelIDs.length; i++) {
      let id = channelIDs[i];
      dataChannels[id].send(data);
    }
    
    addMessage(message, space.self, true);

    $('#sendingMessage').val('');
  }
});


$('#fileSelector').change((event) => {
  const fileList = event.target.files;

  //init files
  files = [];

  if(loadSelectedFiles(fileList)) {
    // activate send file button
  }
});


/*********************************************
 * SOCKET
 *********************************************/
socket.on('connect', function () {
  displayStatus(`socket connected to server : ${socket.id}`)
});

socket.on('join', function (data) {
  let address = data.address;
  let userID = data.userID;

  //set state
  state = STATE_JOINED

  // update UI
  updateSpace(address, userID, state);
  initButtons(state);
  displaySpaceAddress();
  displaySpaceInfo();
  generateQR();

  //mark self id
  space.self = userID;

  displayStatus(`${userID} joined space`);

  //request to room readiness
  socket.emit('check_ready', {address});
});

socket.on('spaceList', function (spaces) {
  displayStatus(`there are ${Object.keys(spaces).length} spaces`);
});

socket.on('full', function () {
  displayStatus(`space is full`);
});

socket.on('leave', function (data) {
  let address = data.address;
  let userID = data.userID;

  state = STATE_LEFT;

  disconnect(userID);
  updateSpace(address, userID, state);
  displaySpaceInfo();
  clearQR();

  if (peerConnections[userID]) {
    sendUserStatus(userID, 'pc', peerConnections[userID].signalingState || peerConnections[userID].readyState);
    sendUserStatus(userID, 'ice', peerConnections[userID].iceConnectionState);
  }
  
  displayStatus(`${userID} left space`);
});

socket.on('request_pc', function (data) {
  let from = data.from;

  displayStatus(`space is ready`);

  // create peer connection and candidate
  createPeerConnection(from);

  displaySpaceInfo();

  // create graph
  createGraph();
});

socket.on('request_offer', function (data) {
  let to = data.to;

  displayStatus(`requested for an offer to ${to}`);

  // create data channel
  createDataChannel(to);

  // create offer
  createOffer(space.address, space.self, to);
});

socket.on('offer', function (event) {
  try {
    let from = event.from;
    let to = event.to;
    let sdp = event.sdp;

    displayStatus(`received an offer from ${from}`);

    // set remote desc
    peerConnections[from].setRemoteDescription(new RTCSessionDescription(sdp));
    displayStatus(`set remote description with user : ${from}`);

    // join data channel
    peerConnections[from].ondatachannel = function (event) {
      displayStatus(`join data channel with user : ${from}`);
      dataChannels[from] = event.channel;

      registerDataChannelCallback(from);
    };

    // answer : cross from and to
    createAnswer(space.address, to, from);
  } catch(e) {
    displayStatus('(ERROR)' + e.message);
  }
});

socket.on('answer', function (event) {
  let from = event.from;
  let sdp = event.sdp;

  displayStatus(`received an answer from user : ${from}`);
  displayStatus('set remote description');
  // set remote desc
  peerConnections[from].setRemoteDescription(new RTCSessionDescription(sdp));
});

socket.on('candidate', function (event) {
  createCandidate(event);
});

socket.on('status', function (data) {
  if (data) {
    updateUserStatus(data);
    displaySpaceInfo();
  }
});

socket.on('log', function (message) {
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
    socket.emit('candidate', {
      type: 'candidate',
      label: event.candidate.sdpMLineIndex,
      id: event.candidate.sdpMid,
      candidate: event.candidate.candidate,
      space: space.address,
      from: space.self,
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
  displayStatus(`connection state : ${peerConnections[targetID].connectionState}`);
  sendUserStatus(targetID, 'connection', peerConnections[targetID].connectionState);

  if (peerConnections[targetID].connectionState == 'disconnected') {
    displayStatus('DETECT DISCONNECT');
  }
}

function onSignalStateChange(event, targetID) {
  try {
    let state = peerConnections[targetID].signalingState || peerConnections[targetID].readyState;
    displayStatus(`signal state : ${state}`);

    sendUserStatus(targetID, 'pc', state);
  } catch(e) {
    displayStatus('(ERROR)' + e.message);
  }
}



function onIceStateChange(event, targetID) {
  displayStatus(`ice state : ${peerConnections[targetID].iceConnectionState}`);
  sendUserStatus(targetID, 'ice', peerConnections[targetID].iceConnectionState);
}


function onIceConnectionStateChange(event, targetID) {
  displayStatus(`ICE event (${event}) from user ${targetID}`);
}

function disconnect(userID) {
  //check who left the room
  if(userID == space.self) {
    let pcIDs = Object.keys(peerConnections);
    for (let i=0; i<pcIDs.length; i++) {
      peerConnections[pcIDs[i]].close();
      peerConnections[pcIDs[i]] = null;
    }
    peerConnections = {};

    // detele all data channels because user(self) left the page
    let dcIDs = Object.keys(dataChannels);
    for (let i=0; i<dcIDs.length; i++) {
      dataChannels[dcIDs[i]].close();
      dataChannels[dcIDs[i]] = null;
    }
    dataChannels = {};
    
    space.self = null;
    space.users = [];

    //video
    pcIDs.map(id=>removeVideoElement(id));
    removeVideoElement(userID);

    localStream = null;
  } else {
    // peer connection
    if (peerConnections[userID]) {
      peerConnections[userID].close();
      peerConnections[userID] = null;
      delete peerConnections[userID];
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
