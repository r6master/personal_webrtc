import React, { useEffect, useRef } from 'react';
import io from 'socket.io-client';
import { SocketContext } from './socketContext';
import { displayStatus } from './utils/util';
// import { displayStatus } from './utils';

const SocketProvider = ({children}) => {
    const socket = useRef(io(`http://localhost:5500/` || 'https://localhost:5600/' || 'https://webrtc.zinnotech.com'))

    useEffect(()=>{
        socket.current.on('connect', function () {
            displayStatus(`socket connected to server : ${socket.current.id}`)
          });


          return () => {
            if (socket && socket.current) {
              socket.current.removeAllListeners();
              socket.current.close();
            }
          };
    },[])

    return (<SocketContext.Provider value={{ socket: socket.current }} >{children} </SocketContext.Provider>)
}

export default SocketProvider;