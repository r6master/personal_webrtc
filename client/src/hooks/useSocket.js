import React, { useContext, useEffect } from 'react';
import { SocketContext } from '../socketContext';

const useSocket = (eventName, eventHandler) => {
    const {socket} = useContext(SocketContext)

    useEffect(()=>{
        socket.on(eventName,eventHandler)

        return () => {
            console.log('SocketIO: removing listener', eventName);
            socket?.off(eventName, eventHandler);
        };
    },[eventHandler])
    
}

export default useSocket;