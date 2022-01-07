import QRCode from "qrcode.react"
import $ from 'jquery'
let qrCode 
let url = window.location.href;

// graph
let bitrateSeries;
let bitrateGraph;
let headerrateSeries;
let packetSeries;
let packetGraph;
let lastResult;


export function extractUrlParameter(name) {
      name = name.replace(/[\[\]]/g, '\\$&');
      let regex = new RegExp('[?&]' + name + '(=([^&#]*)|&|#|$)'), results = regex.exec(url);
      if (!results)
          return null;
      if (!results[2])
          return '';
      return decodeURIComponent(results[2].replace(/\+/g, ' '));
    }

export    function displayStatus(message) {
        if (message) {
          let now = new Date()
          let timeString = now.toLocaleTimeString();
          let currentText = $('#status').val();
      
          let newMessage = timeString + ' ' + message + '\n';
          
          $('#status').text(newMessage + currentText);
      
          console.log(newMessage);
        }
      }
    
     export function addMessage(message, userID, self) {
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

  /*********************************************
        * MEDIA
*********************************************/

// Open camera with at least minWidth and minHeight capabilities
      export async function openCamera(cameraId, minWidth, minHeight, maxFrame) {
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


     export async function getConnectedDevices(type) {
        const devices = await navigator.mediaDevices.enumerateDevices();
        return devices.filter(device => device.kind === type)
      }

      export async function getLocalStream() {
        const cameras = await getConnectedDevices('videoinput');
      
        if (cameras && cameras.length > 0) {
            const stream = await openCamera(cameras[0].deviceId);
            displayStatus('local stream loaded');
            return stream;
        } else {
          return null;
        }
      }

     export async function openScreen() { 
        try {
          return await navigator.mediaDevices.getDisplayMedia({video: true});
        } catch (e) {
          displayStatus('(ERROR)' + e.message);
        }
        
      }

      

