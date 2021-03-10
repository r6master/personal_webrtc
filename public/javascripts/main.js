'use strict';

var localVideo = document.querySelector('#localVideo');
var remoteVideo = document.querySelector('#remoteVideo');

// variables
var roomID;
var isHost;
var localStream;
var remoteStream;
var rtcPeerConnection;
var dataChannel;
var userID;
var userName;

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
var socket = io();

// init buttons
initButtons(STATE_INIT);

// request current room list
socket.emit('requestRoomList');

/*********************************************
 * CUSTOM FUNCTION
 *********************************************/
function displayRoomInfo(roomInfo, userInfo) {
  if (roomInfo && userInfo) {
    var roomInfoString;
    var userInfoString;
    var userDetailInfoString = ""
    var userCount = 0;

    // room info
    roomInfoString = `room info : ${roomInfo.name} (${roomInfo.id})<br/>`;

    // user info
    if (userInfo['host']) {
      userCount++;
      userDetailInfoString = userDetailInfoString + `<br/>host : ${userInfo['host'].name} (${userInfo['host'].id})`
    }
    if (userInfo['guest']) {
      userCount++;
      userDetailInfoString = userDetailInfoString + `<br/>guest : ${userInfo['guest'].name} (${userInfo['guest'].id})`
    }

    userInfoString = `${userCount} users`;

    $("#roomInfo").html(roomInfoString + userInfoString + userDetailInfoString);
  } else {
    $("#roomInfo").html('');
  }
}

function displayStatus(message) {
  if (message) {
    $("#status").text(message)
  } else {
    $("#status").text("")
  }
}

function addMessage(message, userID, self) {
  var messages = messageList.getElementsByClassName("list-group-item");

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

  if (self) {
    newMessage.classList.add("self");
    newMessage.innerHTML = "<span class='badge'>You</span><p>" + message + "</p>";
  } else {
    newMessage.innerHTML = "<span class='badge'>" + userID + "</span><p>" + message + "</p>"
  }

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

  socket.emit('create', {
    id: null,
    name: roomName
  }, {
    id: null,
    name: userName
  });
});

$("#join").click(() => {
  var roomNumber = $("#roomNumber").val()

  //check uuid, user can only join room with uuid
  if (roomNumber.length == 0) {
    alert("Please type a room id")
  } else if (!isUUID(roomNumber)) {
    alert("Please input uuid as a room id")
  } else {
    var userName = validateUserName()

    roomID = roomNumber;
    socket.emit('join', {
      id: roomID,
      name: null
    }, {
      id: null,
      name: userName
    });
  }
});


$("#changeRoomName").click(() => {
  var roomName = $("#roomNumber").val()

  if (roomID == null) {
    alert("Please create a room to change it's name")
  } else if (!isHost) {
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
    userName = newName;

    if (roomID && userID) {
      socket.emit('changeUserName', {
        id: roomID
      }, {
        id: userID,
        name: userName
      });
    }
  }
});


$("#leave").click(() => {
  socket.emit('leave', roomID, userID);

  roomID = null;
  isHost = null;
  userID = null;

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
      userID
    })
    dataChannel.send(data);
    addMessage(message, userID, true);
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

socket.on('created', function (roomInfo, userInfo) {
  initButtons(STATE_CREATED);
  roomID = roomInfo.id;
  userID = userInfo.host.id;

  navigator.mediaDevices.getUserMedia(streamConstraints).then(function (stream) {
    console.log('add local stream')
    localStream = stream;
    localVideo.srcObject = stream;
    isHost = true;
  }).catch(function (err) {
    console.log('An error ocurred when accessing media devices', err);
  });

  displayRoomInfo(roomInfo, userInfo);
});

socket.on('joined', function (roomInfo, userInfo) {
  initButtons(STATE_JOINED);
  roomID = roomInfo.id;
  userID = userInfo.guest.id;

  navigator.mediaDevices.getUserMedia(streamConstraints).then(function (stream) {
    console.log('add local stream')
    isHost = false;
    localStream = stream;
    localVideo.srcObject = stream;
    socket.emit('ready', roomID);
  }).catch(function (err) {
    console.log('An error ocurred when accessing media devices', err);
  });

  displayRoomInfo(roomInfo, userInfo);
});

socket.on('full', function (roomInfo, userInfo) {
  displayRoomInfo(roomInfo, userInfo);
});

socket.on('left', function (roomInfo, userInfo) {
  disconnectPC(false);
  displayRoomInfo(roomInfo, userInfo);
});

socket.on('roomUpdated', function (roomInfo, userInfo) {
  displayRoomInfo(roomInfo, userInfo);
});

socket.on('candidate', function (event) {
  var candidate = new RTCIceCandidate({
    sdpMLineIndex: event.label,
    candidate: event.candidate
  });
  rtcPeerConnection.addIceCandidate(candidate);
});

socket.on('ready', function (roomInfo, userInfo) {
  displayRoomInfo(roomInfo, userInfo);

  if (isHost) {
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
  if (!isHost) {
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

  channel.onmessage = function (message, userID) {
    console.log('message received');
    var json = JSON.parse(message.data)
    addMessage(json.message, json.userID);
  }
}
