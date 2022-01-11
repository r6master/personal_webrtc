import { Button, TextField } from '@mui/material';
import React, { useRef } from 'react';
import { addMessage, displayStatus } from '../../utils/util';
import './Chat.css'


function Chat(props) {

  const messageInput = useRef("")

  const handleSendMessage = () => {
    // let message = $('#sendingMessage').val();
    let message = messageInput.current.value
    console.log(message)
    let length = message.length;
  
    let channelIDs = Object.keys(props.dataChannels.current);
    if (channelIDs.length === 0) {
      displayStatus('Connection has not been initiated. Get two peers in the same space first');
      return;
    }
  
    if (length > 0) {
      let data = JSON.stringify({
        message,
        userID:props.space.current.self
      })
  
      for (let i=0; i<channelIDs.length; i++) {
        let id = channelIDs[i];
        props.dataChannels.current[id].send(data);
      }
      
      addMessage(message, props.space.current.self, true);
  
      // $('#sendingMessage').val('');
      messageInput.current.value = ""
    }
  }

  

    return (
      <div className="chat">
      <ul className='chat-messages list-group chat-body'>
        <li className="list-group-item" data-remove="true">
          No chat messages available
        </li>
      </ul>
      <form 
        onSubmit={(e)=> {
          e.preventDefault()
          handleSendMessage()}}
        className="chat-input"
      >
        <TextField
          id="sendingMessage"
          name="sendingMessage"
          variant="outlined"
          label="Message"
          size="small"
          inputRef={messageInput}
          fullWidth
        ></TextField>
        <Button  type="submit" id="send">Send</Button>
      </form>
    </div>
    );
}

export default Chat;