

export async function joinSpace(spaceID, socket, registerLocalStream) {
 
  // get local stream
  await registerLocalStream();

  if (!spaceID) {
    socket.current.emit('join');
  } else {
    socket.current.emit('join', {spaceID});

  }
}

export    function displayStatus(message) {
        if (message) {
          let now = new Date()
          let timeString = now.toLocaleTimeString();
 
          let currentText = document.querySelector('#status').value 
      
          let newMessage = timeString + ' ' + message + '\n';
          
        
          document.querySelector('#status').textContent = newMessage + currentText
      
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





      

