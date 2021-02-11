'use strict';

var localVideo = document.querySelector('#localVideo');
var remoteVideo = document.querySelector('#remoteVideo');

// variables
var roomNumber;
var localStream;
var remoteStream;
var rtcPeerConnection;
var iceServers = {
    'iceServers': [
        { 'urls': 'stun:stun.services.mozilla.com' },
        { 'urls': 'stun:stun.l.google.com:19302' }
    ]
}
var streamConstraints = { audio: true, video: true };
var isCaller;

// Let's do this
var socket = io();

/*********************************************
 * EVENT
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

/*********************************************
 * SOCKET
 *********************************************/
// message handlers
socket.on('created', function (room) {
  roomNumber = room
  navigator.mediaDevices.getUserMedia(streamConstraints).then(function (stream) {
      localStream = stream;
      localVideo.srcObject = stream;
      isCaller = true;
  }).catch(function (err) {
      console.log('An error ocurred when accessing media devices', err);
  });
});

socket.on('joined', function (room) {
  roomNumber = room
  navigator.mediaDevices.getUserMedia(streamConstraints).then(function (stream) {
      localStream = stream;
      localVideo.srcObject = stream;
      socket.emit('ready', roomNumber);
  }).catch(function (err) {
      console.log('An error ocurred when accessing media devices', err);
  });
});

socket.on('candidate', function (event) {
  var candidate = new RTCIceCandidate({
      sdpMLineIndex: event.label,
      candidate: event.candidate
  });
  rtcPeerConnection.addIceCandidate(candidate);
});

socket.on('ready', function () {
  if (isCaller) {
      rtcPeerConnection = new RTCPeerConnection(iceServers);
      rtcPeerConnection.onicecandidate = onIceCandidate;
      rtcPeerConnection.ontrack = onAddStream;
      rtcPeerConnection.addTrack(localStream.getTracks()[0], localStream);
      rtcPeerConnection.addTrack(localStream.getTracks()[1], localStream);
      rtcPeerConnection.createOffer()
          .then(sessionDescription => {
              rtcPeerConnection.setLocalDescription(sessionDescription);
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
      rtcPeerConnection = new RTCPeerConnection(iceServers);
      rtcPeerConnection.onicecandidate = onIceCandidate;
      rtcPeerConnection.ontrack = onAddStream;
      rtcPeerConnection.addTrack(localStream.getTracks()[0], localStream);
      rtcPeerConnection.addTrack(localStream.getTracks()[1], localStream);
      rtcPeerConnection.setRemoteDescription(new RTCSessionDescription(event));
      rtcPeerConnection.createAnswer()
          .then(sessionDescription => {
              rtcPeerConnection.setLocalDescription(sessionDescription);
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
  rtcPeerConnection.setRemoteDescription(new RTCSessionDescription(event));
})

socket.on('log', function (message) {
  console.log(`server : ${message}`);
  displayStatus(message);
});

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
  remoteVideo.srcObject = event.streams[0];
  remoteStream = event.stream;
}

function displayStatus(message) {
  if (message) {
    $("#status").text(message)
  } else {
    $("#status").text("")
  }
}


