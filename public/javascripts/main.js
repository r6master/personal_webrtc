'use strict';

var localVideo = document.querySelector('#localVideo');
var remoteVideo = document.querySelector('#remoteVideo');

// variables
var localStream;
var remoteStream;
var rtcPeerConnection;
var dataChannel;
var roomID;
var users;
var userMe;
var files;

const USER_INIT = 0;
const USER_HOST = 1;
const USER_GUEST = 2;

const STATE_INIT = 0;
const STATE_CREATED = 1;
const STATE_JOINED = 2;

//for chat
var messageList = document.querySelector(".chat-messages");

var iceServers = {
  'iceServers': [{
      'urls': 'stun:stun.services.mozilla.com'
    },
    {
      'urls': 'stun:stun.l.google.com:19302'
    },
    {
      'urls': 'turn:192.158.29.39:3478?transport=udp',
      'credential': 'JZEOEt2V3Qb0y27GRntt2u2PAYA=',
      'username': '28224511:1379330808'
    },
    {
      'urls': 'turn:192.158.29.39:3478?transport=tcp',
      'credential': 'JZEOEt2V3Qb0y27GRntt2u2PAYA=',
      'username': '28224511:1379330808'
    }
  ]
}
var streamConstraints = {
  audio: true,
  video: true
};

// Let's do this
setUserInfo(USER_INIT, null);

var socket = io();

// init buttons
initButtons(STATE_INIT);

// request current room list
socket.emit('requestRoomList');

/*********************************************
 * CUSTOM FUNCTION
 *********************************************/
function setUserInfo(type, usersInfo) {
  if (type == USER_INIT) {
    users = {};

    userMe = {};
    userMe['id'] = null;
    userMe['name'] = null;
    userMe['isHost'] = null;
  } else if (type == USER_HOST) {
    users = usersInfo;
    userMe = usersInfo['host'];
    userMe['isHost'] = true;
  } else if (type == USER_GUEST) {
    users = usersInfo;
    userMe = usersInfo['guest'];
    userMe['isHost'] = false;
  } else {
    users = usersInfo;
  }
}

function findUser(userID) {
  var user;

  if (users.host && users.host.id === userID) {
    user = users.host;
  } else if (users.guest && users.guest.id === userID) {
    user = users.guest;
  }

  return user;
}

function displayRoomInfo(roomInfo, usersInfo) {
  if (roomInfo && usersInfo) {
    var roomInfoString;
    var usersInfoString;
    var userDetailInfoString = ""
    var userCount = 0;

    // room info
    roomInfoString = `Room<br/>${roomInfo.name} (${roomInfo.id})<br/>`;

    // user info
    if (usersInfo['host']) {
      userCount++;
      userDetailInfoString = userDetailInfoString + `<br/>host : ${usersInfo['host'].name} (${usersInfo['host'].id})`
    }
    if (usersInfo['guest']) {
      userCount++;
      userDetailInfoString = userDetailInfoString + `<br/>guest : ${usersInfo['guest'].name} (${usersInfo['guest'].id})`
    }

    usersInfoString = `User(${userCount} users)`;

    $("#roomInfo").html(roomInfoString + usersInfoString + userDetailInfoString);
  } else {
    $("#roomInfo").html('');
  }
}

function displayStatus(message) {
  if (message) {
    var now = new Date()
    var timeString = now.toLocaleTimeString();
    var currentText = $("#status").val();

    var newMessage = timeString + ' ' + message + '\n';
    
    $("#status").text(newMessage + currentText);

    console.log(newMessage);
  }
}

function addMessage(message, userID, self) {
  var messages = messageList.getElementsByClassName("list-group-item");
  var user;

  // Check for any messages that need to be removed
  var messageCount = messages.length;
  for (var i = 0; i < messageCount; i++) {
    var msg = messages[i];

    if (msg.dataset.remove === "true") {
      messageList.removeChild(msg);
    }
  };

  var newMessage = document.createElement("li");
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
  var userName = $("#userName").val()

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

function initButtons(state) {
  var totalButtons = ['create', 'join', 'changeRoomName', 'leave', 'changeUserName', 'send'];
  var enables = [];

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

async function loadSelectedFiles(fileList) {
  var totalFiles = fileList.count;
  var successCount = 0;

  for (const file of fileList) {
    // Not supported in Safari for iOS.
    const name = file.name ? file.name : 'NOT SUPPORTED';
    // Not supported in Firefox for Android or Opera for Android.
    const type = file.type ? file.type : 'NOT SUPPORTED';
    // Unknown cross-browser support.
    const size = file.size ? file.size : 'NOT SUPPORTED';
    // console.log({file, name, type, size});

    displayStatus(`reading file : ${file.name} ${file.type} ${file.size}`);

    //read file
    try {
      var loadedFile = await readFile(file);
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
        // console.log(`Progress: ${Math.round(percent)}`);
        displayStatus(`Progress: ${Math.round(percent)}`);
      }
    }

    reader.readAsDataURL(file);
  });

  // reader.addEventListener('progress', (event) => {
  //   if (event.loaded && event.total) {
  //     const percent = (event.loaded / event.total) * 100;
  //     // console.log(`Progress: ${Math.round(percent)}`);
  //     displayStatus(`Progress: ${Math.round(percent)}`);
  //   }

  //   reader.addEventListener('load', (event) => {
  //     displayStatus(`file load completed`);

  //     files.push(reader.result)
  //   });

  //   reader.addEventListener('error', (event) => {
  //     displayStatus(`file load error`);
  //   });
  // });
  // reader.readAsDataURL(file);
}


function readFile(file) {
  const reader = new FileReader();

  reader.addEventListener('progress', (event) => {
    if (event.loaded && event.total) {
      const percent = (event.loaded / event.total) * 100;
      // console.log(`Progress: ${Math.round(percent)}`);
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
  var CHUNK_LEN = 64000;
  var len = file.data.byteLength,
    n = len / CHUNK_LEN | 0;

  displayStatus('Sending a total of ' + len + ' byte(s)');
  dataChannel.send(len);

  // split the photo and send in chunks of about 64KB
  for (var i = 0; i < n; i++) {
    var start = i * CHUNK_LEN,
      end = (i + 1) * CHUNK_LEN;
    displayStatus(start + ' - ' + (end - 1));
    dataChannel.send(file.data.subarray(start, end));
  }

  // send the reminder, if any
  if (len % CHUNK_LEN) {
    console.log('last ' + len % CHUNK_LEN + ' byte(s)');
    dataChannel.send(file.data.subarray(n * CHUNK_LEN));
  }
}

function receiveDataChromeFactory() {
  var buf, count;

  return function onmessage(event) {
    if (typeof event.data === 'string') {
      buf = window.buf = new Uint8ClampedArray(parseInt(event.data));
      count = 0;
      displayStatus('Expecting a total of ' + buf.byteLength + ' bytes');
      return;
    }

    var data = new Uint8ClampedArray(event.data);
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
  var userName = validateUserName()
  var roomName = $("#roomNumber").val()

  //check room name
  if (roomName.length == 0) {
    roomName = null
  }

  userMe.name = userName;

  socket.emit('create', {
    id: null,
    name: roomName
  }, userMe);
});

$("#join").click(() => {
  var roomNumber = $("#roomNumber").val()

  //check uuid, user can only join room with uuid
  if (roomNumber.length == 0) {
    alert("Please type a room id")
  } else if (!isUUID(roomNumber)) {
    alert("Please input uuid as a room id")
  } else {
    var userName = validateUserName();
    userMe.name = userName;

    roomID = roomNumber;
    socket.emit('join', {
      id: roomID,
      name: null
    }, userMe);
  }
});


$("#changeRoomName").click(() => {
  var roomName = $("#roomNumber").val()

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
  var newName = $("#userName").val()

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
  setUserInfo(USER_INIT, null);

  initButtons(STATE_INIT);
  disconnectPC(true);
  displayRoomInfo(null, null);
});


$("#send").click(() => {
  var message = $("#sendingMessage").val()
  var length = message.length

  if (!dataChannel) {
    displayStatus('Connection has not been initiated. Get two peers in the same room first');
    return;
  } else if (dataChannel.readyState === 'closed') {
    displayStatus('Connection was lost. Peer closed the connection.');
    return;
  }

  if (length > 0) {
    var data = JSON.stringify({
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
socket.on('welcome', function (socketID) {
  console.log(`socket connected : ${socketID}`)
});

socket.on('roomList', function (rooms) {
  displayStatus(`there are ${Object.keys(rooms).length} rooms`);
});

socket.on('created', function (data) {
  var roomInfo = data.roomInfo;
  var usersInfo = data.usersInfo;

  initButtons(STATE_CREATED);
  roomID = roomInfo.id;
  setUserInfo(USER_HOST, usersInfo);
  // userID = usersInfo.host.id;

  navigator.mediaDevices.getUserMedia(streamConstraints).then(function (stream) {
    console.log('add local stream')
    localStream = stream;
    localVideo.srcObject = stream;
    // isHost = true;
  }).catch(function (err) {
    console.log('An error ocurred when accessing media devices', err);
  });

  displayRoomInfo(roomInfo, usersInfo);
});

socket.on('joined', function (data) {
  var roomInfo = data.roomInfo;
  var usersInfo = data.usersInfo;

  initButtons(STATE_JOINED);
  roomID = roomInfo.id;
  setUserInfo(USER_GUEST, usersInfo);
  // userID = usersInfo.guest.id;

  navigator.mediaDevices.getUserMedia(streamConstraints).then(function (stream) {
    console.log('add local stream')
    // isHost = false;
    localStream = stream;
    localVideo.srcObject = stream;
    socket.emit('ready', roomID);
  }).catch(function (err) {
    console.log('An error ocurred when accessing media devices', err);
  });

  displayRoomInfo(roomInfo, usersInfo);
});

socket.on('full', function (data) {
  var roomInfo = data.roomInfo;
  var usersInfo = data.usersInfo;

  displayRoomInfo(roomInfo, usersInfo);
});

socket.on('left', function (data) {
  var roomInfo = data.roomInfo;
  var usersInfo = data.usersInfo;

  disconnectPC(false);
  displayRoomInfo(roomInfo, usersInfo);
});

socket.on('roomUpdated', function (data) {
  var roomInfo = data.roomInfo;
  var usersInfo = data.usersInfo;

  setUserInfo(null, usersInfo);
  displayRoomInfo(roomInfo, usersInfo);
});

socket.on('candidate', function (event) {
  var candidate = new RTCIceCandidate({
    sdpMLineIndex: event.label,
    candidate: event.candidate
  });
  rtcPeerConnection.addIceCandidate(candidate);
});

socket.on('ready', function (data) {
  var roomInfo = data.roomInfo;
  var usersInfo = data.usersInfo;

  displayRoomInfo(roomInfo, usersInfo);

  if (userMe.isHost) {
    console.log('room is ready, creating peer connection...')
    rtcPeerConnection = new RTCPeerConnection(iceServers);
    rtcPeerConnection.onicecandidate = onIceCandidate;
    rtcPeerConnection.ontrack = onAddStream;
    rtcPeerConnection.addTrack(localStream.getTracks()[0], localStream);
    rtcPeerConnection.addTrack(localStream.getTracks()[1], localStream);

    rtcPeerConnection.onconnectionstatechange = onConnectionStateChange;

    //data channel
    console.log('Creating data channel');
    dataChannel = rtcPeerConnection.createDataChannel('message');
    onDataChannelCreated(dataChannel);

    console.log('create offer')
    rtcPeerConnection.createOffer()
      .then(sessionDescription => {
        console.log('set local description')
        rtcPeerConnection.setLocalDescription(sessionDescription);
        console.log('send offer')
        socket.emit('offer', {
          type: 'offer',
          sdp: sessionDescription,
          room: roomID
        });
      })
      .catch(error => {
        console.log(error)
      })
  }
});

socket.on('offer', function (event) {
  if (!userMe.isHost) {
    console.log('received an offer, creating peer connection...')
    rtcPeerConnection = new RTCPeerConnection(iceServers);
    rtcPeerConnection.onicecandidate = onIceCandidate;
    rtcPeerConnection.ontrack = onAddStream;
    rtcPeerConnection.addTrack(localStream.getTracks()[0], localStream);
    rtcPeerConnection.addTrack(localStream.getTracks()[1], localStream);

    rtcPeerConnection.onconnectionstatechange = onConnectionStateChange;

    //data channel
    rtcPeerConnection.ondatachannel = function (event) {
      console.log('joining data channel:', event.channel);
      dataChannel = event.channel;
      onDataChannelCreated(dataChannel);
    };

    console.log('set remote description')
    rtcPeerConnection.setRemoteDescription(new RTCSessionDescription(event));
    console.log('create answer')
    rtcPeerConnection.createAnswer()
      .then(sessionDescription => {
        console.log('set local description')
        rtcPeerConnection.setLocalDescription(sessionDescription);
        console.log('send answer')
        socket.emit('answer', {
          type: 'answer',
          sdp: sessionDescription,
          room: roomID
        });
      })
      .catch(error => {
        console.log(error)
      })
  }
});

socket.on('answer', function (event) {
  console.log('set remote description')
  rtcPeerConnection.setRemoteDescription(new RTCSessionDescription(event));
})

socket.on('log', function (message) {
  console.log(`[SERVER MESSAGE] ${message}`);
  displayStatus(message);
});


/*********************************************
 * SIGNALING FUNCTIONS
 *********************************************/
// handler functions
function onIceCandidate(event) {
  if (event.candidate) {
    console.log('sending ice candidate');
    socket.emit('candidate', {
      type: 'candidate',
      label: event.candidate.sdpMLineIndex,
      id: event.candidate.sdpMid,
      candidate: event.candidate.candidate,
      room: roomID
    })
  }
}

function onAddStream(event) {
  console.log('add remote stream')
  remoteVideo.srcObject = event.streams[0];
  remoteStream = event.stream;
}

function onConnectionStateChange(event) {
  console.log(rtcPeerConnection.connectionState)

  if (rtcPeerConnection.connectionState == 'disconnected') {
    console.log('DETECT DISCONNECT');
    disconnectPC(false);
  }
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

function onDataChannelCreated(channel) {
  console.log('data channel created :', channel);

  channel.onopen = function () {
    console.log('Channel opened');
  };

  channel.onclose = function () {
    console.log('Channel closed');
  }

  channel.onmessage = function (message) {
    console.log('message received');
    var json = JSON.parse(message.data)
    addMessage(json.message, json.userID);
  }
}
