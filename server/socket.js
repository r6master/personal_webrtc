const { LoopDetected } = require('http-errors');
let socketIO = require('socket.io');
let io;
const config = require('../config/config');
const logger = require('./utils/logger')('socket.js');
require("events").captureRejections = true;

let spaces = {};
/*
spaces = {
    ADDRESS: {
        users:[
            {
                id,
                status_pc,
                status_ice,
                status_connection
            }
        ]
        host
    }
}
*/

// constants
const JOIN_SPACE = 1;
const LEAVE_SPACE = 2;
const DISCONNECT_SPACE = 3;

function generateRandomKey() {
    let result = "";
    for (let i = 0; i < config.RTC_MAX_ADDRESS_LENGTH; i++) {
        result += String.fromCharCode(65 + Math.round(Math.random() * 25));
    }
    return result;
}

function checkSpaceAvailablity(address) {
    if (spaces[address].users.length < config.RTC_MAX_CLIENT) {
        return true;
    } else {
        let error = new Error('space is full');
        error.type = 'full';
        throw error;
    }
}

function checkSpaceReady(address) {
    if (spaces[address].users.length >= config.RTC_MIN_CLIENT) {
        logger.info(`space is ready : ${address}`);
        return true;
    } else {
        return false
    }
}

function handleLeave(address, userID) {
    let handledAddress = [];
    if (userID) {
        if (address && spaces[address]) {
            //remove user from the space
            spaces[address].users = spaces[address].users.filter(user=>user.id != userID);

            handledAddress = [address];
        } else {
            logger.info('system failed to retireve space address, traverse all spaces to handle leaving user');

            //traverse spaces to find the address
            //FIX ME : THIS WILL CONSUILE RESOURCES, NEED TO ENHANCE LOGIC
            let spaceAddress = Object.keys(spaces);
            
            for (let i=0; i<spaceAddress.length; i++) {
                let tmpAddress = spaceAddress[i];
                let users = spaces[tmpAddress].users;
    
                if (users.findIndex(user=>user.id == userID) > 0) {
                    spaces[tmpAddress].users = spaces[tmpAddress].users.filter(user=>user.id != userID);
                    handledAddress.push(tmpAddress);
                }
            }
        }
    
        // space destruction
        if (spaces[address] && spaces[address].users.length == 0) {
            delete spaces[address];
            logger.info(`space(${address}) is deleted`);
        }
    } else {
        logger.error('can not handle user leaving, user id is not provided');
    }

    return handledAddress;
}

function updateSpace(type, address, userID, isHost) {
    try {
        if (spaces[address] == undefined) {
            spaces[address] = {};
            spaces[address].users = [];
            spaces[address].host = null;

            logger.info(`space(${address}) is created by ${userID}, total ${Object.keys(spaces).length} spaces`);
        }

        if (type == JOIN_SPACE) {
            if (checkSpaceAvailablity(address)) {
                let user = {};
                user.id = userID;
                user.status_pc = null;
                user.status_ice = null;
                user.status_connection = null;

                //add user to space
                spaces[address].users.push(user);

                if(isHost) {
                    spaces[address].host = userID;
                }

                logger.info(`user(${userID}) joined a space(${address})`);
            }
        } else if (type == LEAVE_SPACE) {
            handleLeave(address, userID);
        }
    } catch (e) {
        throw new Error(e.message);
    }
}

function updateUserStatus(address, userID, type, status) {
    try {
        //find user node
        let [user] = spaces[address].users.filter(user=>{if(user.id == userID) return user});

        if(!user.status_pc) user['status_pc'] = null;
        if(!user.status_ice) user['status_ice'] = null;
        if(!user.status_connection) user['status_connection'] = null;
    
        if (user) {
            if (type == 'pc') {
                user['status_pc'] = status;
            } else if (type == 'ice') {
                user['status_ice'] = status;
            } else if (type == 'connection') {
                user['status_connection'] = status;
            }
        }

        return spaces[address].users;
    } catch (e) {
        logger.error(e.message);
    }
}

function getHostID(address) {
    if (spaces[address] && spaces[address].host) {
        return spaces[address].host;
    } else {
        return null;
    }
}
function extractUserList(address) {
    let users = spaces[address].users;

    if (users) {
        return users.map(user=>user.id);
    } else {
        return null;
    }

}


function getSpaceList() {
    return spaces.map(space=>space.address);
}

module.exports.listen = (server) => {
    /* SOCKET EMIT options
    io.sockets.in(space).emit() : It broadcasts the data to all the socket clients which are connected to the space
    io.sockets.to(space).emit() : it broadcasts the data to all the socket clients
    socket.broadcast.to(space).emit() : Broadcast to space except the sender
    io.sockets.emit() : Send message to all
    */

    // added cors option to connect with react 
    io = socketIO(server,{cors:{origin:'*'}});
    logger.info('socket established');

    io.sockets.on('connection', (socket)=> {
        logger.info(`socket connected : ${socket.id}`);

        function log(address, message, topic) {
            let customTopic;

            if (topic) {
                customTopic = topic
            } else {
                customTopic = 'log'
            }

            if(address) {
                io.in(address).emit(customTopic, message);
                // socket.broadcast.to(address).emit(customTopic, message);
            } else {
                socket.emit(customTopic, message);
            }
            logger.info(message);
        }

        // event handling
        socket.on('requestspaceList', ()=> {
            socket.emit('spaceList', getSpaceList()); 
        });

        socket.on('join', (spaceInfo)=> {
            /*
            spaceInfo = {
                address,
                isHost
            }
             */
            // validate address (from HUB : address exists, from rtcTest : no address yet)
            let spaceAddress;

            // check if the space information is passed from another system
            if (spaceInfo.address) {
                spaceAddress = spaceInfo.address
            } else {
                spaceAddress = generateRandomKey();
            }
            try {   
                // update space state
                updateSpace(JOIN_SPACE, spaceAddress, socket.id, spaceInfo.isHost ?? null);

                // join space
                if(!socket.spaceAddress) {
                    socket.join(spaceAddress);
                    
                    //set spaced address
                    socket.spaceAddress = spaceAddress;
                }

                // notify join to others
                socket.to(spaceAddress).emit('joined', {spaceInfo: spaceAddress, usersInfo: socket.id, isHost: spaceInfo.isHost ?? null});
                // notify join to me
                socket.emit('joined', {spaceInfo: spaceAddress, usersInfo: socket.id, isHost: spaceInfo.isHost ?? null});
                
                // check if the space is ready
                if(checkSpaceReady(spaceAddress)) {
                    /* sending ready
                        newUser : new user
                        users : all user list
                    */
                    let newUser = socket.id;
                    let users = extractUserList(spaceAddress);
                    
                    //send to others
                    socket.to(spaceAddress).emit('ready', {newUser, users});
                    //send to me
                    socket.emit('ready', {newUser, users});
                }
            } catch (e) {
                log(spaceAddress, e.message, e.type ?? null);
            }
        });

        socket.on('candidate', (event)=> {
            /* sending candidate
            sender : new user
            receiver : existing user
            */
            let sender = event.sender;
            let receiver = event.receiver;
            if (receiver) {
                //send offer to target user
                socket.broadcast.to(receiver).emit('candidate', event);
            } else {
                //broadcast to room
                socket.broadcast.to(event.space).emit('candidate', event);
            }
        });

        socket.on('offer', (event)=> {
            /* sending offer
            sender : new user
            receiver : existing user
            */
            let sender = event.sender;
            let receiver = event.receiver;
            let sdp = event.sdp;
        
            if (receiver) {
                //send offer to target user
                socket.broadcast.to(receiver).emit('offered', {sdp, sender, receiver});
            } else {
                //broadcast to room
                socket.to(event.space).emit('offered', {sdp, sender, receiver});
            }
            
            log(event.space, `received offer from user : ${socket.id}`);         
        });

        socket.on('answer', (event)=> {
            /* sending offer
            sender : existing user
            receiver : new user
            */
            let sender = event.sender;
            let receiver = event.receiver;
            let sdp = event.sdp;

            if (receiver) {
                //send offer to target user
                socket.broadcast.to(receiver).emit('answered', {sdp, sender, receiver});
            } else {
                //broadcast to room
                socket.to(event.space).emit('answered', {sdp, sender, receiver});
            }
            
            log(event.space, `received answer from space : ${socket.id}`);
        });

        socket.on('leave', (address, userID)=> {
            if(address) {
                // leave space
                handleLeave(address, userID);

                //send to others                   
                socket.to(address).emit('left', {spaceInfo:address, userInfo:userID});
                socket.leave(address);
                socket.spaceAddress = null;

                log(address, `user leaved space : ${userID}`);
            }
        });

        socket.on('status', (event)=> {
            let address = event.address;
            let userID = event.userID;
            let type = event.type;
            let status = event.status;
            
            let userStatus = updateUserStatus(address, userID, type, status);

            socket.to(address).emit('status', userStatus);
            socket.emit('status', userStatus);
        });

        socket.on('disconnect', (event)=> {
            let address = socket.spaceAddress;
            let userID = socket.id;

            if (address) {
                socket.leave(address);
                socket.spaceAddress = null;
            }

            let addressList = handleLeave(address, userID);

            
            addressList.map(address=>{
                socket.to(address).emit('left', {spaceInfo:address, userInfo:userID});
            })

            logger.info(`user(${userID}) disconnected`)
            
        });
    });
}
