import React, { useRef } from 'react';
import { Socket } from 'socket.io-client';



function Video({id, stream}) {
    const videoElement = useRef({})
    console.log(stream,'videoo')
    videoElement.current.srcObject =stream
    let targetID = id || Socket.id;
    return (
        <div className="videoContainer" id={`remoteVideo_${targetID}`}>
        <video 
            id={`vid_${targetID}`}
            autoPlay
            muted
            playsInline
            ref={videoElement}
        >
        </video>
        <div className='videoLabel'>{targetID}</div>
        </div>
    );
}

export default Video;