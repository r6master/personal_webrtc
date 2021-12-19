import React,{useEffect, useRef, useState} from 'react';
import styles from './TestPage.module.css'
import Stack from '@mui/material/Stack';
import { Button, Grid, TextField, Divider } from '@mui/material';
import { chatBody, message, spaceButton, spaceInput, userInfoStack, videoGrid } from './TestPageStyle';
import VideoCard from './VideoCard';

import RealTimeChart from './RealTimeChart';

import RoomInfo from '../RoomInfo/RoomInfo';

// import { style } from '@mui/system';

// const Chart = require("react-chartjs-2").Chart;





function TestPage(props) {
    const [fileName, setFileName] = useState('선택된 파일 없음')

     const appendScript = (scriptToAppend) => {
        const script = document.createElement("script");
        script.type = "text/javascript"
        script.src = scriptToAppend;
        script.async = true;
        document.body.appendChild(script);
    }

    useEffect(()=>{
            // const script = document.createElement("script");
            // script.type = "text/javascript"
            // script.src = "/javascript/main.js ";
            // script.async = true;
            // document.body.appendChild(script);
    
            appendScript("/lib/jquery.js")
            appendScript("https://cdn.socket.io/4.4.0/socket.io.min.js")
            appendScript("/javascript/main.js")
            // appendScript("/javascript/graph.js")
            appendScript("/lib/adapter.js")
            appendScript("/lib/qrcode.min.js")
            // appendScript("/lib/graph.js")

    })


    return (
        <main      id='left' className={styles.MainLayout}>
            <Stack className={styles.LeftChild}
           
                divider={<Divider/>}
            >
                <Grid container className={styles.Video} width={'100%'}  justifyContent='center' alignItems='center' >
                    <Grid item style={videoGrid} >
                        <VideoCard userName={"user1"}/>
                    </Grid>
                    <Grid item style={videoGrid} >
                        <VideoCard userName={"user2"}/>
                    </Grid>
                    <Grid item style={videoGrid} >
                        <VideoCard userName={"user3"}/>
                    </Grid>
                    <Grid item style={videoGrid}  >
                        <VideoCard userName={"user4"}/>
                    </Grid>
                </Grid>
                <section className={styles.TrafficInfo}>
                    <div className={styles.RealTimeGraph}>
                        <span>Bit Rate</span>
                        <div >
                        <RealTimeChart/>
                        </div>
                    </div>
                    <div className={styles.RealTimeGraph}>
                        <span>Packets sent per second</span>
                        <div >
                        <RealTimeChart/>
                        </div>
                    </div>

                </section>
                <section className={styles.Log}>
                    <textarea className={styles.LogText}
                    readOnly
                    ></textarea>
                </section>
            </Stack>
            <Stack className={styles.RightChild}
                    divider={<Divider/>}
            >
                <RoomInfo/>
                {/* <section className={styles.Info}>
                    <Stack 
                    direction='row' 
                    justifyContent='center' 
                    alignItems='center' 
                    spacing={5}
                    style={spaceInput}
                    >
                        <TextField variant='outlined' fullWidth label='Address' size='small'></TextField>
                        <Button style={spaceButton} size='small' variant='outlined'>Create</Button>
                        <Button style={spaceButton} size='small' variant='outlined'>Join</Button>
                        <Button style={spaceButton} size='small' variant='outlined'>Leave</Button>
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
                </section> */}
                <section className={styles.Chat}>
                    <Stack
                    style={chatBody}
                    className={styles.ChatScrollBar}
                    >
                        <div>No chat messages available</div>
                    </Stack>
                    <Stack
                        style={message}
                        alignItems='center'
                        direction='row'
                    >
                        <TextField
                            variant='outlined'
                            label='Message'
                            size='small'
                            fullWidth
                        ></TextField>
                        <Button>Send</Button>
                    </Stack>
                </section>
                <section className={styles.Etc}>
                    <form className={styles.EtcForm} action="">
                        <label htmlFor="upload-file" className={styles.FileLabel}>
                            <input 
                            // style={{backgroundColor:'black'}}
                            style={{display:'none'}}
                            type="file" 
                            id='upload-file'
                            name='file-input'
                            onChange={(e)=>{
                                console.log(e.target.files)
                                setFileName(e.target.files[0].name)
                            }}
                            />
                            <Button
                            variant='outlined'
                            component='span'
                            >Choose File</Button>
                            <div>{fileName}</div>
                        </label>
                            <Button>Send File</Button>
                    </form>
                </section>
            </Stack>
        </main>
    );
}

export default TestPage;