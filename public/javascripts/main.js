'use strict';

var localVideo = document.querySelector('#localVideo');
var remoteVideo = document.querySelector('#remoteVideo');

// variables
var roomNumber;
var localStream;
var remoteStream;
var rtcPeerConnection;
var dataChannel;
var userID;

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
var isCaller;

// Let's do this
var socket = io();


/*********************************************
 * CUSTOM FUNCTION
 *********************************************/
function displayRoomInfo(currentUsers) {
  var roomInfo

  if (currentUsers) {
    roomInfo = `room ID : ${roomNumber}, clients : ${currentUsers}`
  } else {
    roomInfo = `room ID : ${roomNumber}`
  }
  $("#roomInfo").text(roomInfo)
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


/*********************************************
 * USER EVENT
 *********************************************/
$("#create").click(() => {
  socket.emit('create');
});


$("#join").click(() => {
  var room = $("#roomNumber").val()

  if (room === '') {
    alert("Please type a room number")
  } else {
    roomNumber = room;
    socket.emit('join', roomNumber);
  }
});

$("#disconnect").click(() => {
  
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
    var data = JSON.stringify({message, userID})
    dataChannel.send(data);
    addMessage(message, userID, true);
  }
});


/*********************************************
 * SOCKET
 *********************************************/
// message handlers
socket.on('welcome', function (room) {
  alert(`socket connected : ${room}`)
});

socket.on('created', function (room, currentUsers) {
  roomNumber = room
  userID = room
  navigator.mediaDevices.getUserMedia(streamConstraints).then(function (stream) {
    console.log('add local stream')
    localStream = stream;
    localVideo.srcObject = stream;
    isCaller = true;
  }).catch(function (err) {
    console.log('An error ocurred when accessing media devices', err);
  });

  displayRoomInfo(currentUsers);
});

socket.on('joined', function (room, currentUsers) {
  roomNumber = room
  userID = room
  navigator.mediaDevices.getUserMedia(streamConstraints).then(function (stream) {
    console.log('add local stream')
    localStream = stream;
    localVideo.srcObject = stream;
    socket.emit('ready', roomNumber);
  }).catch(function (err) {
    console.log('An error ocurred when accessing media devices', err);
  });

  displayRoomInfo(currentUsers);
});

socket.on('full', function (room, currentUsers) {
  displayRoomInfo(currentUsers);
});

socket.on('candidate', function (event) {
  var candidate = new RTCIceCandidate({
    sdpMLineIndex: event.label,
    candidate: event.candidate
  });
  rtcPeerConnection.addIceCandidate(candidate);
});

socket.on('ready', function (currentUsers) {
  displayRoomInfo(currentUsers);

  if (isCaller) {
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
          room: roomNumber
        });
      })
      .catch(error => {
        console.log(error)
      })
  }
});

socket.on('offer', function (event) {
  if (!isCaller) {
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
          room: roomNumber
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
      room: roomNumber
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
    disconnectPC();
  }
}

function disconnectPC() {
  displayRoomInfo(1);

  rtcPeerConnection.close();
  // rtcPeerConnection = null;
}

function onDataChannelCreated(channel) {
  console.log('data channel created :', channel);

  channel.onopen = function () {
    console.log('Channel opened');
  };

  channel.onclose = function () {
    console.log('Channel closed');
  }

  channel.onmessage = function(message, userID) {
    console.log('message received');
    var json = JSON.parse(message.data)
    addMessage(json.message, json.userID);
  }
}
