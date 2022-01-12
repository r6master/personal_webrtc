// import React, { useRef } from 'react';




// function Video({id, stream,socketID}) {
//     const videoElement = useRef({})
//     console.log(stream,'videoo')
//     videoElement.current.srcObject =stream
//     // let targetID = id || socket.curret.id;
//     let targetID = id || socketID;
    
//     return (
//         <div className="videoContainer" id={`remoteVideo_${targetID}`}>
//         <video 
//             id={`vid_${targetID}`}
//             autoPlay
//             muted
//             playsInline
//             ref={videoElement}
//         >
//         </video>
//         <div className='videoLabel'>{targetID}</div>
//         </div>
//     );
// }

// export default Video;