'use strict';
//socket
let socket = io();

// constants
const USER_INIT = 0;
const USER_HOST = 1;
const USER_GUEST = 2;

const STATE_INIT = 0;
const STATE_CREATED = 1;
const STATE_JOINED = 2;
const STATE_LEFT = 3;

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
let remoteStream;
let rtcPeerConnection;
let dataChannel;
let files;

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
      status_pc,
      status_ice,
      status_connection
    }
  ],
  host
}
*/

// state
let state = STATE_INIT;

// video
let localVideo = document.querySelector('video#localVideo');
let remoteVideo = document.querySelector('video#remoteVideo');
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

  $("#spaceNumber").val(autoJoinAddress);
  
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
  name = name.replace(/[\[\]]/g, "\\$&");
  let regex = new RegExp("[?&]" + name + "(=([^&#]*)|&|#|$)"), results = regex.exec(url);
  if (!results)
      return null;
  if (!results[2])
      return '';
  return decodeURIComponent(results[2].replace(/\+/g, " "));
}

function generateQR() {
  let params = makeUrlParams('&type=REMOTE');
  let info = `${url}${params}`

  if (info) {
    let qrcodeContainer = document.getElementById("qrcode");
    qrcodeContainer.innerHTML = "";
    qrCode = new QRCode(qrcodeContainer, {
      text: info,
      width: 128,
      height: 128,
      colorDark: "#5868bf",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.H
    });
  } else {
    alert("QR generate error");
  }
}
function clearQR() {
  qrCode.clear();
  $('#qrcode').html('');
}

function clearSpaceAddress() {
  $("#spaceAddress").html('');
}

function initButtons() {
let totalButtons = ['create', 'join', 'leave', 'send'];
let enables = [];

// set button status
switch (state) {
  case STATE_INIT:
    // enables : create, join
    enables = ['create', 'join', 'changeUserName'];
    break;
  case STATE_CREATED:
    // enables : change space name, disconnect, change user name, send
    enables = ['leave', 'send'];
    break;
  case STATE_JOINED:
    // enables : disconnect, change user name, send
    enables = ['leave', 'send'];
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

function sendUserStatus(type, status, user) {
  let address = user ? user : space.address;
  let userID = socket.id;
  let status_pc = null;
  let status_ice = null;
  let status_connection = null;

  if (type == 'pc'){
    status_pc = status;
  } else if (type == 'ice'){
    status_ice = status;
  } else if (type == 'connection'){
    status_connection = status;
  }
  socket.emit('status', {address, userID, status_pc, status_ice, status_connection});
}

async function getConnectedDevices(type) {
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices.filter(device => device.kind === type)
}

// Open camera with at least minWidth and minHeight capabilities
async function openCamera(cameraId, minWidth, minHeight) {
  const constraints = {
      'audio': true,
      'video': {
          'deviceId': cameraId,
          'width': {'min': minWidth},
          'height': {'min': minHeight}
          }
      }

  return await navigator.mediaDevices.getUserMedia(constraints);
}

async function getLocalStream(minWidth, minHeight) {
  const cameras = await getConnectedDevices('videoinput');

  if (cameras && cameras.length > 0) {
      // Open first available video camera with a resolution of 1280x720 pixels
      const stream = await openCamera(cameras[0].deviceId, minWidth, minHeight);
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
      localStream = await getLocalStream(1280, 720);

      // playback local stream
      localVideo.srcObject = localStream;
      displayStatus('local stream playback registered successfully');
    }
  } catch (e) {
    displayStatus('error opening video camera', e);
  }
}

function registerRemoteStream() {
  remoteVideo.srcObject = remoteStream;
  displayStatus('remote stream playback registered successfully');
}

function createPeerConnection() {
  try {
    // create peer connection
    displayStatus('creating peer connection...');
    
    rtcPeerConnection = new RTCPeerConnection(iceServers);
    sendUserStatus('pc', rtcPeerConnection.signalingState || rtcPeerConnection.readyState);
    sendUserStatus('ice', rtcPeerConnection.iceConnectionState);

    // add event handlers
    rtcPeerConnection.onicecandidate = onIceCandidate;
    rtcPeerConnection.ontrack = onRemoteStreamReceived;
    
    localStream.getTracks().forEach(track => rtcPeerConnection.addTrack(track, localStream));
    rtcPeerConnection.onsignalingstatechange = onSignalStateChange;
    rtcPeerConnection.onconnectionstatechange = onConnectionStateChange;
    rtcPeerConnection.oniceconnectionstatechange = onIceStateChange;

  } catch (e) {
    displayStatus(e.message);
  }
}

function createDataChannel() {
  displayStatus('creating data channel...');
  dataChannel = rtcPeerConnection.createDataChannel('message');
  
  registerDataChannelCallback();
}

function registerDataChannelCallback() {
  // add event handlers
  dataChannel.onopen = onChannelStateChange;
  dataChannel.onclose = onChannelStateChange;
  dataChannel.onmessage = onChannelMessageReceive;
}

function createOffer(address) {
  const offerOptions = {
    offerToReceiveAudio: 1,
    offerToReceiveVideo: 1
  };

  try {
    displayStatus('create offer...');

    rtcPeerConnection.createOffer(offerOptions)
      .then(sessionDescription => {
        displayStatus('set local description')
        rtcPeerConnection.setLocalDescription(sessionDescription);
        displayStatus('send offer')
        socket.emit('offer', {
          type: 'offer',
          sdp: sessionDescription,
          space: address
        });
      })
      .catch(error => {
        displayStatus(error)
      })
  } catch (e) {
    displayStatus(`Failed to create session description: ${e.toString()}`);
  }
}

function createAnswer(address) {
  try {
    displayStatus('create answer...');

    rtcPeerConnection.createAnswer()
      .then(sessionDescription => {
        displayStatus('set local description')
        rtcPeerConnection.setLocalDescription(sessionDescription);
        displayStatus('send answer')
        socket.emit('answer', {
          type: 'answer',
          sdp: sessionDescription,
          space: address
        });
      })
      .catch(error => {
        displayStatus(error)
      })
  } catch (e) {
    displayStatus(`Failed to create session description: ${e.toString()}`);
  }
}

async function joinSpace(address) {
  // get local stream
  await registerLocalStream();

  if (!address) {
    socket.emit('join', {isHost: true});
  } else {
    socket.emit('join', {address});
  }
}

function displaySpaceAddress(isHost) {
  let spaceAddressString = '';

  if (isHost) {
    spaceAddressString = makeUrl();
  } else {
    spaceAddressString = url;
  }

  spaceAddressString += '</br>';
  
  $("#spaceAddress").html(spaceAddressString);
}

function displaySpaceInfo() {
  let spaceInfoString = '';
  let usersInfoString = '';
  let userCount = 0;

  // space info
  if (!space.address) {
    spaceInfoString = 'Space is not creted yet <br/>';
  }

  space.users.map(user=>{
    usersInfoString += user.id;
    if (user.id == space.host) {
      usersInfoString += ' (Host)';
    }

    //status
    usersInfoString += `Peer: ${user.status_pc ?? 'N/A'}<br/>`;
    usersInfoString += `Peer: ${user.status_ice ?? 'N/A'}<br/>`;
    usersInfoString += `Peer: ${user.status_connection ?? 'N/A'}<br/>`;
    usersInfoString += '<br/>';
  })

  userCount = space.users.length;

  $("#spaceInfo").html(`${spaceInfoString} ${userCount} users<br/> ${usersInfoString}`);
}

function updateSpace(address, userID, state) {
  if (!space.users) {
    space['users'] = [];
    space['host'] = null;
  }

  space.address = address;

  if (state == STATE_CREATED || state == STATE_JOINED) {
    let user = {};
    user.id = userID;
    user.status_pc = null;
    user.status_ice = null;
    user.status_connection = null;

    space.users.push(user);
    if(state == STATE_CREATED) {
      space.host = userID;
    }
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

function updateUserStatus(userID, type, status) {
  //find user node
  let [user] = users.filter(user=>{if(user.id == userID) return user});

  if(!user[status_pc]) user[status_pc] = null;
  if(!user[status_ice]) user[status_ice] = null;
  if(!user[status_connection]) user[status_connection] = null;

  if (user) {
    if (type == 'pc') {
      user[status_pc] = status;
    } else if (type == 'ice') {
      user[status_ice] = status;
    } else if (type == 'connection') {
      user[status_connection] = status;
    }
  }
}

function displayStatus(message) {
  if (message) {
    let now = new Date()
    let timeString = now.toLocaleTimeString();
    let currentText = $("#status").val();

    let newMessage = timeString + ' ' + message + '\n';
    
    $("#status").text(newMessage + currentText);

    console.log(newMessage);
  }
}

function addMessage(message, userID, self) {
  let messages = messageList.getElementsByClassName("list-group-item");
  let user;

  // Check for any messages that need to be removed
  let messageCount = messages.length;
  for (let i = 0; i < messageCount; i++) {
    let msg = messages[i];

    if (msg.dataset.remove === "true") {
      messageList.removeChild(msg);
    }
  };

  let newMessage = document.createElement("li");
  newMessage.classList.add("list-group-item");

  if (self) {
    newMessage.classList.add("self");
    // newMessage.innerHTML = "<span class='badge'>You</span><p>" + message + "</p>";
  } else {
    // newMessage.innerHTML = "<span class='badge'>" + userID + "</span><p>" + message + "</p>"
  }

  newMessage.innerHTML = "<span class='badge'>" + userID + "</span><p>" + message + "</p>"

  messageList.appendChild(newMessage);
};

function validateUserName() {
  let userName = $("#userName").val()

  // check user name
  if (userName.length == 0) {
    userName = 'unknown'
  }

  return userName
}

function isUUID(uuid) {
  let s = "" + uuid;

  s = s.match("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$");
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
      displayStatus(error.message);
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

  displayStatus('Sending a total of ' + len + ' byte(s)');
  dataChannel.send(len);

  // split the photo and send in chunks of about 64KB
  for (let i = 0; i < n; i++) {
    let start = i * CHUNK_LEN,
      end = (i + 1) * CHUNK_LEN;
    displayStatus(start + ' - ' + (end - 1));
    dataChannel.send(file.data.subarray(start, end));
  }

  // send the reminder, if any
  if (len % CHUNK_LEN) {
    displayStatus('last ' + len % CHUNK_LEN + ' byte(s)');
    dataChannel.send(file.data.subarray(n * CHUNK_LEN));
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
$("#dc").click(() => {
  rtcPeerConnection.close();
});

$("#create").click(() => {
  joinSpace();
});

$("#join").click(() => {
  let spaceAddress = $("#spaceNumber").val()

  //check uuid, user can only join space with uuid
  if (spaceAddress.length == 0) {
    alert("Please type a space id")
  } else {
    joinSpace(spaceAddress);
  }
});

$("#leave").click(() => {
  socket.emit('leave', space.address, socket.id);

  state = STATE_LEFT;

  disconnectPC();
  updateSpace(space.address, socket.id, state);
  displaySpaceInfo();
  clearQR();
  displayStatus(`${socket.id} left space`);

  state = STATE_INIT;
  initButtons(state);
  displayStatus(`buttons are initialized`);
});


$("#send").click(() => {
  let message = $("#sendingMessage").val()
  let length = message.length

  if (!dataChannel) {
    displayStatus('Connection has not been initiated. Get two peers in the same space first');
    return;
  } else if (dataChannel.readyState === 'closed') {
    displayStatus('Connection was lost. Peer closed the connection.');
    return;
  }

  if (length > 0) {
    let data = JSON.stringify({
      message,
      userID:socket.id
    })
    dataChannel.send(data);
    addMessage(message, socket.id, true);

    $("#sendingMessage").val("");
  }
});


$("#fileSelector").change((event) => {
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

socket.on('joined', function (data) {
  let address = data.spaceInfo;
  let userID = data.usersInfo;
  let isHost = data.isHost;
  
  if (isHost) {
    state = STATE_CREATED;
  } else {
    state = STATE_JOINED
  }

  // update UI
  updateSpace(address, userID, state);
  initButtons(state);
  displaySpaceAddress(state);
  displaySpaceInfo();
  generateQR();

  displayStatus(`${userID} joined space`);
});

socket.on('spaceList', function (spaces) {
  displayStatus(`there are ${Object.keys(spaces).length} spaces`);
});

socket.on('full', function () {
  displayStatus(`space is full`);
});

socket.on('left', function (data) {
  let address = data.spaceInfo;
  let userID = data.userInfo;

  state = STATE_LEFT;

  disconnectPC();
  updateSpace(address, userID, state);
  displaySpaceInfo();
  clearQR();

  sendUserStatus('pc', rtcPeerConnection.signalingState || rtcPeerConnection.readyState, userID);
  sendUserStatus('ice', rtcPeerConnection.iceConnectionState, userID);
  displayStatus(`${userID} left space`);
});

socket.on('candidate', function (event) {
  try {
    let candidate = new RTCIceCandidate({
      sdpMLineIndex: event.label,
      candidate: event.candidate
    });
    rtcPeerConnection.addIceCandidate(candidate);
  } catch (e) {
    displaySpaceInfo(e.message);
  }

});

socket.on('ready', function (data) {
  displayStatus(`space is ready`);

  // create peer connection
  createPeerConnection();

  //do graph
  TrafficGraph.doInterval(rtcPeerConnection);
  TrafficGraph.syntheticVideoStream();
  
  if (data.host == socket.id) {
    // create data channel
    createDataChannel();

    // create offer
    createOffer(space.address);
  }


  bitrateSeries = new TimelineDataSeries();
  bitrateGraph = new TimelineGraphView('bitrateGraph', 'bitrateCanvas');
  bitrateGraph.updateEndDate();

  headerrateSeries = new TimelineDataSeries();
  headerrateSeries.setColor('green');

  packetSeries = new TimelineDataSeries();
  packetGraph = new TimelineGraphView('packetGraph', 'packetCanvas');
  packetGraph.updateEndDate();
});

socket.on('offered', function (event) {
  displayStatus('received an offer');
  displayStatus('set remote description');

  // set remote desc
  rtcPeerConnection.setRemoteDescription(new RTCSessionDescription(event));
  
  // join data channel
  rtcPeerConnection.ondatachannel = function (event) {
    displayStatus('joining data channel...');
    dataChannel = event.channel;

    registerDataChannelCallback();
  };

  // answer
  createAnswer(space.address);
});

socket.on('answered', function (event) {
  displayStatus('received an answer');
  displayStatus('set remote description');
  rtcPeerConnection.setRemoteDescription(new RTCSessionDescription(event));
});

socket.on('status', function (data) {
  let userID = data.userID;
  let type = data.type;
  let status = data.status;

  updateUserStatus(userID, type, status);
  displaySpaceInfo();
});

socket.on('log', function (message) {
  displayStatus(`[SERVER MESSAGE] ${message}`);
  displayStatus(message);
});


/*********************************************
 * SIGNALING FUNCTIONS
 *********************************************/
// handler functions
function onIceCandidate(event) {
  if (event.candidate) {
    displayStatus('sending ice candidate');
    socket.emit('candidate', {
      type: 'candidate',
      label: event.candidate.sdpMLineIndex,
      id: event.candidate.sdpMid,
      candidate: event.candidate.candidate,
      space: space.address
    })
  }
}

function onRemoteStreamReceived(event) {
  displayStatus('remote stream received');

  if (remoteVideo.srcObject !== event.streams[0]) {
    remoteStream = event.streams[0];
    registerRemoteStream();
  }
}

function onConnectionStateChange(event) {
  displayStatus(`connection state : ${rtcPeerConnection.connectionState}`);
  sendUserStatus('connection', rtcPeerConnection.connectionState);

  if (rtcPeerConnection.connectionState == 'disconnected') {
    displayStatus('DETECT DISCONNECT');
    
    // auto reconnect
    // create offer
    // createOffer(space.address);  
  }
}

function onSignalStateChange(event) {
  let state = rtcPeerConnection.signalingState || rtcPeerConnection.readyState
  displayStatus(`signal state : ${state}`);

  sendUserStatus('pc', state);
}



function onIceStateChange(event) {
  displayStatus(`ice state : ${rtcPeerConnection.iceConnectionState}`);
  sendUserStatus('ice', rtcPeerConnection.iceConnectionState);
}


function onIceConnectionStateChange(event) {
  displayStatus(`ICE event : ${event}`);
}

function disconnectPC(isDisconnectAll) {
  // peer connection
  if (rtcPeerConnection) {
    rtcPeerConnection.close();
     rtcPeerConnection = null;
  }

  if (remoteStream) {
    remoteStream = null;
    remoteVideo.srcObject = remoteStream;
  }

  // data channel
  if (dataChannel) {
    dataChannel.close();
  }
}

function onChannelStateChange() {
  const readyState = dataChannel.readyState;
  displayStatus('Send channel state is: ' + readyState);
  if (readyState === 'open') {
    displayStatus('Channel opened');
    // do enable buttons if needed
  } else {
    displayStatus('Channel closed');
    // do disable buttons if needed
  }
}

function onChannelMessageReceive(event) {
  try {
    displayStatus('message received');
    let json = JSON.parse(event.data)
    addMessage(json.message, json.userID);
  } catch (e) {
    displayStatus(e.message);
  }
}