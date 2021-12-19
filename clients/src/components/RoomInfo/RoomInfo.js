import { Button, Stack, TextField } from '@mui/material';
import styles from './RoomInfo.module.css'
import React, { useEffect, useRef, useState } from 'react';
import { spaceButton, spaceInput, userInfoStack } from './RoomInfoStyles';
import QrCodeIcon from '@mui/icons-material/QrCode';

import io from 'socket.io-client'

function RoomInfo(props) {
    const [roomNumber,setRoomNumber] = useState('');

    const socket = useRef()

    const handleChange = (e) => setRoomNumber(e.target.value);

    // const handleCreate = () => {
    //     console.log('ROOM NUMBER', roomNumber);
    //     socket.current.emit('create', {
    //         id:null,
    //         name:roomNumber,
    //     })
      
    // }

    const  handleJoin = () => {
        if(!roomNumber) {
            alert('Please type a room id');
        } else {
            socket.current.emit('join',{
                id: roomNumber,
                name:null
            })
            // console.log('emit',socket.current.emit('join'))
           
        }
    }

    const handleLeave = () => {
        socket.current.on('join',(data)=>console.log(data.id))
    }

    // useEffect(()=>{
    //     socket.current = io.connect(window.location.host)
    //     console.log(socket.current,"current")
    // })


    return (
        <section className={styles.Info}>
        <Stack 
        direction='row' 
        justifyContent='center' 
        alignItems='center' 
        spacing={5}
        style={spaceInput}
        >
            <TextField onChange={handleChange} 
                    value={roomNumber}
                id='roomNumber'
                name='roomNumber'            
                variant='outlined' fullWidth label='Address' size='small' ></TextField>
            <Button  id='create' style={spaceButton} size='small' variant='outlined'>Create</Button>
            <Button onClick={handleJoin} style={spaceButton} size='small' variant='outlined'>Join</Button>
            <Button onClick={handleLeave} style={spaceButton} size='small' variant='outlined'>Leave</Button>
        </Stack>
        <div className={styles.InfoLabel}>
            <span>Space: </span>
            <QrCodeIcon fontSize='large'/>
        </div>
        <Stack 
        style={userInfoStack}
        >
            <div className={styles.UserInfo}>
                <div>user_id</div>
                <ul>
                    <li>Peer:</li>
                    <li>ICE:</li>
                    <li>Connection:</li>
                </ul>
            </div>

        </Stack>
    </section>
    );
}

export default RoomInfo;