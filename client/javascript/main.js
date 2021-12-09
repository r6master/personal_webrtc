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

// webRTC variables
let localStream;
let remoteStream;
let rtcPeerConnection;
let dataChannel;

// room object
let space = {};
/*
room: {
  address,
  users:[],
  host
}
*/

// state
let state = STATE_INIT;

let roomID;
let users;
let userMe;
let files;



const iceServers = {
  'iceServers': [{
      'urls': 'stun:stun.services.mozilla.com'
    },
    {
      'urls': 'stun:stun.l.google.com:19302'
    },
    {
      'urls': 'turn:turn1.zinnotech.com',
      'credential': 'zinnortc',
      'username': 'zinnortcpw'
    }
  ]
}
// let streamConstraints = {
//   audio: true,
//   video: true
// };

// video
let localVideo = document.querySelector('video#localVideo');
let remoteVideo = document.querySelector('video#remoteVideo');
//chat
const messageList = document.querySelector('.chat-messages');

// Let's do this
// setUserInfo(USER_INIT, null);

// init buttons
initButtons(state);

// get local stream
registerLocalStream();


/*********************************************
 * CUSTOM FUNCTION
 *********************************************/
 function initButtons() {
  let totalButtons = ['create', 'join', 'changeRoomName', 'leave', 'changeUserName', 'send'];
  let enables = [];

  // set button status
  switch (state) {
    case STATE_INIT:
      // enables : create, join
      enables = ['create', 'join', 'changeUserName'];
      break;
    case STATE_CREATED:
      // enables : change room name, disconnect, change user name, send
      enables = ['changeRoomName', 'leave', 'changeUserName', 'send'];
      break;
    case STATE_JOINED:
      // enables : disconnect, change user name, send
      enables = ['leave', 'changeUserName', 'send'];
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
    // get local stream
    localStream = await getLocalStream(1280, 720);

    // playback local stream
    localVideo.srcObject = localStream;
    displayStatus('local stream playback registered successfully');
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

    localStream.getTracks().forEach(track => rtcPeerConnection.addTrack(track, localStream));

    // add event handlers
    rtcPeerConnection.ontrack = onRemoteStreamReceived;
    rtcPeerConnection.onicecandidate = onIceCandidate;
    rtcPeerConnection.onconnectionstatechange = onConnectionStateChange;
  } catch (e) {
    displayStatus(e.message);
  }
}

function createDataChannel() {
  displayStatus('creating data channel...');
  dataChannel = rtcPeerConnection.createDataChannel('message');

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
        displayStatus('offer sent')
        socket.emit('offer', {
          type: 'offer',
          sdp: sessionDescription,
          room: address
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
        displayStatus('answer sent')
        socket.emit('answer', {
          type: 'answer',
          sdp: sessionDescription,
          room: address
        });
      })
      .catch(error => {
        displayStatus(error)
      })
  } catch (e) {
    displayStatus(`Failed to create session description: ${e.toString()}`);
  }
}

function displaySpaceInfo() {
  let roomInfoString = '';
  let usersInfoString = '';
  let userCount = 0;

  // room info
  if (space.address && space.address.length > 0) {
    roomInfoString = `Space Address : ${space.address}<br/>`;
  } else {
    roomInfoString = 'Space is not creted yet <br/>';
  }

  space.users.map(user=>{
    usersInfoString += user;
    if (user == space.host) {
      usersInfoString += ' (Host)';
    }
    usersInfoString += '<br/>';
  })

  userCount = space.users.length;

  $("#roomInfo").html(`${roomInfoString} ${userCount} users<br/> ${usersInfoString}`);
}

function updateSpace(address, userID, state) {
  if (!space.users) {
    space['users'] = [];
    space['host'] = null;
  }

  space.address = address;

  if (state == STATE_CREATED) {
    space.users.push(userID);
    space.host = userID;
  } else if (state == STATE_JOINED) {
    space.users.push(userID);
  } else if (state == STATE_LEFT) {
    space.users = space.users.filter(user=>user != userID);

    if (space.users.length == 0) {
      space.host = null;
    }
  }
}

function findUser(userID) {
  let user;

  if (users.host && users.host.id === userID) {
    user = users.host;
  } else if (users.guest && users.guest.id === userID) {
    user = users.guest;
  }

  return user;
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

  user = findUser(userID);

  if (self) {
    newMessage.classList.add("self");
    // newMessage.innerHTML = "<span class='badge'>You</span><p>" + message + "</p>";
  } else {
    // newMessage.innerHTML = "<span class='badge'>" + userID + "</span><p>" + message + "</p>"
  }

  newMessage.innerHTML = "<span class='badge'>" + user.name + "</span><p>" + message + "</p>"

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
$("#create").click(() => {
  socket.emit('join', {isHost: true});
});

$("#join").click(() => {
  let roomNumber = $("#roomNumber").val()

  //check uuid, user can only join room with uuid
  if (roomNumber.length == 0) {
    alert("Please type a room id")
  } else {
    
    socket.emit('join', {address: roomNumber});
  }
});


$("#changeRoomName").click(() => {
  let roomName = $("#roomNumber").val()

  if (roomID == null) {
    alert("Please create a room to change it's name")
  } else if (!userMe.isHost) {
    alert("Only host can chagne the room name")
  } else if (roomNumber.length == 0) {
    alert("Please enter room name")
  } else {
    socket.emit('changeRoomName', {
      id: roomID,
      name: roomName
    });
  }
});

$("#changeUserName").click(() => {
  let newName = $("#userName").val()

  if (newName.length == 0) {
    alert("Please enter user name")
  } else {
    userMe.name = newName;

    if (roomID && userMe.id) {
      socket.emit('changeUserName', {
        id: roomID
      }, userMe);
    }
  }
});


$("#leave").click(() => {
  socket.emit('leave', roomID, userMe.id);

  roomID = null;
  // isHost = null;
  // userID = null;
  // setUserInfo(USER_INIT, null);

  initButtons(STATE_INIT);
  disconnectPC(true);
  displaySpaceInfo(null, null);
});


$("#send").click(() => {
  let message = $("#sendingMessage").val()
  let length = message.length

  if (!dataChannel) {
    displayStatus('Connection has not been initiated. Get two peers in the same room first');
    return;
  } else if (dataChannel.readyState === 'closed') {
    displayStatus('Connection was lost. Peer closed the connection.');
    return;
  }

  if (length > 0) {
    let data = JSON.stringify({
      message,
      userID:userMe.id
    })
    dataChannel.send(data);
    addMessage(message, userMe.id, true);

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
  let address = data.roomInfo;
  let userID = data.usersInfo;
  let isHost = data.isHost;
  
  if (isHost) {
    state = STATE_CREATED;
  } else {
    state = STATE_JOINED
  }

  displayStatus(`${userID} joined space`);

  // create peer connection
  createPeerConnection();
  createDataChannel();
  
  // update UI
  updateSpace(address, userID, state);
  initButtons(state);

  displaySpaceInfo();
});

// socket.on('created', function (data) {
//   let address = data.roomInfo;
//   let userID = data.usersInfo;

//   // create peer connection
//   createPeerConnection(STATE_CREATED);
//   createDataChannel();

//   // update UI
//   updateSpace(address, userID, STATE_CREATED);
//   initButtons(STATE_CREATED);

//   displaySpaceInfo();
// });


socket.on('roomList', function (rooms) {
  displayStatus(`there are ${Object.keys(rooms).length} rooms`);
});

socket.on('full', function (data) {
  let roomInfo = data.roomInfo;
  let usersInfo = data.usersInfo;

  displaySpaceInfo(roomInfo, usersInfo);
});

socket.on('left', function (data) {
  let roomInfo = data.roomInfo;
  let usersInfo = data.usersInfo;

  disconnectPC(false);
  displaySpaceInfo(roomInfo, usersInfo);
});

socket.on('roomUpdated', function (data) {
  let roomInfo = data.roomInfo;
  let usersInfo = data.usersInfo;

  // setUserInfo(null, usersInfo);
  displaySpaceInfo(roomInfo, usersInfo);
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
  displayStatus(`room is ready`);

  if (data.host == socket.id) {
    // create offer
    createOffer(space.address);
  }
});

socket.on('offered', function (event) {
  displayStatus('received an offer');
  displayStatus('set remote description');

  // set remote desc
  rtcPeerConnection.setRemoteDescription(new RTCSessionDescription(event));

  // answer
  createAnswer(space.address);
});

socket.on('answered', function (event) {
  displayStatus('received an answer');
  displayStatus('set remote description');
  rtcPeerConnection.setRemoteDescription(new RTCSessionDescription(event));
})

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
      room: roomID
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
  displayStatus(rtcPeerConnection.connectionState)

  if (rtcPeerConnection.connectionState == 'disconnected') {
    displayStatus('DETECT DISCONNECT');
    disconnectPC(false);
  }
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


  if (isDisconnectAll && localStream) {
    // localStream.close();
    localStream = null
  }

  // remoteStream.close();
  if (remoteStream) {
    remoteStream = null;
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