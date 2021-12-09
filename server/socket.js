const { LoopDetected } = require('http-errors');
let socketIO = require('socket.io');
let io;
const config = require('../config/config');
const logger = require('./utils/logger')('socket.js');

let rooms = {};
/*
rooms = {
    ADDRESS: {
        users:[],
        host
    }
}
*/

// constants
const CREATE_ROOM = 0;
const JOIN_ROOM = 1;
const LEAVE_ROOM = 2;
const UPDATE_ROOM_NAME = 3;
const UPDATE_USER_NAME = 4;
const DISCONNECT_ROOM = 5;

function generateRandomKey() {
    let result = "";
    for (let i = 0; i < config.RTC_MAX_ADDRESS_LENGTH; i++) {
        result += String.fromCharCode(65 + Math.round(Math.random() * 25));
    }
    return result;
}

function checkRoomAvailablity(address) {
    if (rooms[address].users.length < config.RTC_MAX_CLIENT) {
        return true;
    } else {
        let error = new Error('room is full');
        error.type = 'full';
        throw error;
    }
}

function checkRoomReady(address) {
    if (rooms[address].users.length == config.RTC_MAX_CLIENT) {
        logger.info(`room is ready : ${address}`)
        return true;
    } else {
        return false
    }
}

function updateRoom(type, address, userID, isHost) {
    try {
        if (rooms[address] == undefined) {
            rooms[address] = {};
            rooms[address].users = [];
            rooms[address].host = null;

            logger.info(`room(${address}) is created by ${userID}`);
        }

        if (type == JOIN_ROOM) {
            if (checkRoomAvailablity(address)) {
                //add user to room
                rooms[address].users.push(userID);

                if(isHost) {
                    rooms[address].host = userID;
                }

                logger.info(`user(${userID}) joined a room(${address})`);
            }
        } else if (type == LEAVE_ROOM) {
            //remove user from room
            rooms[address].users = rooms[address].users.filter(user=>user != userID);

            // room destruction
            if (rooms[address].users.length == 0) {
                delete rooms[address];
                logger.info(`room(${address}) is deleted`);
            }
        }
    } catch (e) {
        throw new Error(e.message);
    }
}

function getHostID(address) {
    if (rooms[address] && rooms[address].host) {
        return rooms[address].host;
    } else {
        return null;
    }
}

function createRoom(address, userSocketID) {
    // let userID = validateInput(userInfo.id, socket.id);
    // let roomName = validateInput(roomInfo.name, `${userID}'s room`);

    // // remapping info
    // roomInfo['name'] = roomName;
    // userInfo.id = userID

    // // udpate room status
    // updateRoomInfo(CREATE_ROOM, roomInfo, userInfo);

    // // socket setting
    // socket.roomUUID = roomInfo.id
    // socket.join(roomInfo.id);
    // socket.emit('created', {roomInfo, usersInfo:getUsersInfo(roomInfo.id)});

    // log(roomInfo.id, `${userInfo.name} created a room : ${roomInfo.id}`);
}

function joinRoom(socket, roomInfo, userInfo) {
    let userID = validateInput(userInfo.id, socket.id);

    // remapping info
    userInfo.id = userID

    // udpate room status
    updateRoomInfo(JOIN_ROOM, roomInfo, userInfo);

    // socket setting
    socket.roomUUID = roomInfo.id
    socket.join(roomInfo.id);
    socket.emit('joined', {roomInfo, usersInfo:getUsersInfo(roomInfo.id)});

    log(roomInfo.id, `${userInfo.name} joined a room : ${roomInfo.id}`);
}


function updateRoomInfo(type, roomInfo, userInfo) {
    /* ROOM STRUCTURE
    rooms = {
        id : {
            name,
            password,
            host : {
                id,
                name
            }
            guest   : {
                id,
                name
            }
        }
    }
    */
    if (roomInfo.id) {
        if (type == CREATE_ROOM) {
            //param : roomID, roomName, hostID, hostName
            let room = roomInfo.name
            let host = userInfo

            rooms[roomInfo.id] = {name:room};
            rooms[roomInfo.id]['host'] = host;
        } else if (type == JOIN_ROOM) {
            //param : roomID, guestID, guestName
            let guest = userInfo;

            rooms[roomInfo.id]['guest'] = guest;
        } else if (type == DISCONNECT_ROOM) {
            //param : roomID, userID
            if (rooms[roomInfo.id].host && rooms[roomInfo.id].host.id == userInfo.id) {
                delete rooms[roomInfo.id].host;
            } else if (rooms[roomInfo.id].guest && rooms[roomInfo.id].guest.id == userInfo.id) {
                delete rooms[roomInfo.id].guest;
            }

            //delete room if there is no user
            if (!rooms[roomInfo.id].host && !rooms[roomInfo.id].guest) {
                delete rooms[roomInfo.id];
            }
        } else if (type == UPDATE_ROOM_NAME) {
            //param : roomID, roomName
            if (rooms[roomInfo.id]) {
                rooms[roomInfo.id]['name'] = roomInfo.name;
            }
            logger.info(rooms);
        } else if (type == UPDATE_USER_NAME) {
            //param : roomID, userID, guestName
            if (rooms[roomInfo.id]) {
                if (rooms[roomInfo.id].host.id == userInfo.id) {
                    rooms[roomInfo.id].host.name = userInfo.name;
                } else if (rooms[roomInfo.id].guest.id == userInfo.id) {
                    rooms[roomInfo.id].guest.name = userInfo.name;
                }
            }
            logger.info(rooms);
        }
    }
}

function getRoomList() {
    return rooms
}

function getRoomInfo(roomID) {
    if (rooms[roomID]) {
        let room = rooms[roomID];
        let roomInfo = {}


        roomInfo['id'] = roomID;
        roomInfo['name'] = room.name;

        return roomInfo;
    } else {
        return null;
    }
}

function getUsersInfo(roomID) {
    if (rooms[roomID]) {
        let room = rooms[roomID];
        let usersInfo = {}

        if (room['host']) {
            usersInfo['host'] = room['host']
        }

        if (room['guest']) {
            usersInfo['guest'] = room['guest']
        }

        return usersInfo;
    } else {
        return null;
    }
}

function getClientCount(roomID) {
    let numClients = 0;

    if (rooms[roomID]) {
        if (rooms[roomID]['host']) {
            numClients++;
        }
        if (rooms[roomID]['guest']) {
            numClients++;
        }
    }

    return numClients
}

function validateInput(value, alternativeValue) {
    // let value

    if (value == null || value.length == 0) {
        value = alternativeValue
    }

    return value
}

module.exports.listen = (server) => {
    /* SOCKET EMIT options
    io.sockets.in(ROOM).emit() : It broadcasts the data to all the socket clients which are connected to the room
    io.sockets.to(ROOM).emit() : it broadcasts the data to all the socket clients
    socket.broadcast.to(ROOM).emit() : Broadcast to room except the sender
    io.sockets.emit() : Send message to all
    */
    io = socketIO(server);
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
        socket.on('requestRoomList', ()=> {
            socket.emit('roomList', getRoomList()); 
        });

        socket.on('create', (roomInfo)=> {
            try {
                let roomAddress
                // check if the room information is passed from another system
                if (roomInfo && roomInfo.address) {
                    roomAddress = roomInfo.address
                } else {
                    roomAddress = generateRandomKey();
                }
                
                // create a room
                updateRoom(CREATE_ROOM, roomAddress, socket.id);

                // join room
                socket.join(roomAddress);

                // notify room is created
                socket.emit('created', {roomInfo: roomAddress, usersInfo: socket.id});
            } catch (e) {
                log(roomAddress, e.message, e.type ?? null);
            }
        });

        socket.on('join', (roomInfo)=> {
            /*
            roomInfo = {
                address,
                isHost
            }
             */
            // validate address (from HUB : address exists, from rtcTest : no address yet)
            let roomAddress;

            // check if the room information is passed from another system
            if (roomInfo.address) {
                roomAddress = roomInfo.address
            } else {
                roomAddress = generateRandomKey();
            }
            try {   
                // update room state
                updateRoom(JOIN_ROOM, roomAddress, socket.id, roomInfo.isHost ?? null);

                // join room
                socket.join(roomAddress);

                // notify join to others
                socket.to(roomAddress).emit('joined', {roomInfo: roomAddress, usersInfo: socket.id, isHost: roomInfo.isHost ?? null});
                // notify join to me
                socket.emit('joined', {roomInfo: roomAddress, usersInfo: socket.id, isHost: roomInfo.isHost ?? null});
                
                // check if the room is ready
                if(checkRoomReady(roomAddress)) {
                    //send to others
                    socket.to(roomAddress).emit('ready', {host: getHostID(roomAddress)});
                    //send to me
                    socket.emit('ready', {host: getHostID(roomAddress)});
                }
            } catch (e) {
                log(roomAddress, e.message, e.type ?? null);
            }
        });

        // socket.on('ready', (roomID)=> {
        //     socket.broadcast.to(roomID).emit('ready', {roomInfo:getRoomInfo(roomID), usersInfo:getUsersInfo(roomID)});

        //     log(roomID, `room is ready : ${roomID}`);
        // });

        socket.on('candidate', (event)=> {
            // log(event.room, `candidate from user : ${socket.id}`);
            socket.broadcast.to(event.room).emit('candidate', event);
        });

        socket.on('offer', (event)=> {
            log(event.room, `offer from user : ${socket.id}`);
            socket.in(event.room).emit('offered', event.sdp);
        });

        socket.on('answer', (event)=> {
            log(event.room, `answer from room : ${socket.id}`);
            socket.in(event.room).emit('answered', event.sdp);
        });

        socket.on('changeRoomName', (roomInfo)=> {
            updateRoomInfo(UPDATE_ROOM_NAME, roomInfo, null);
            io.sockets.in(roomInfo.id).emit('roomUpdated', {roomInfo:getRoomInfo(roomInfo.id), usersInfo:getUsersInfo(roomInfo.id)});
        });

        socket.on('changeUserName', (roomInfo, userInfo)=> {
            updateRoomInfo(UPDATE_USER_NAME, roomInfo, userInfo);
            io.sockets.in(roomInfo.id).emit('roomUpdated', {roomInfo:getRoomInfo(roomInfo.id), usersInfo:getUsersInfo(roomInfo.id)});
        });

        socket.on('leave', (roomID, userID)=> {
            if(roomID) {
                // leave room
                updateRoomInfo(DISCONNECT_ROOM, {id:roomID}, {id:userID});

                socket.broadcast.to(roomID).emit('left', {roomInfo:getRoomInfo(roomID), usersInfo:getUsersInfo(roomID)});
                socket.leave(roomID);

                log(roomID, `user leaved room : ${userID}`);
                logger.info(`there are ${Object.keys(getRoomList()).length} rooms`);
            }
        });

        socket.on('disconnect', (event)=> {
            if (socket.roomUUID) {
                let roomID = socket.roomUUID;
                let userID = socket.id;

                // leave room
                updateRoomInfo(DISCONNECT_ROOM, {id:roomID}, {id:userID});

                socket.broadcast.to(roomID).emit('left', {roomInfo:getRoomInfo(roomID), usersInfo:getUsersInfo(roomID)});
                socket.leave(roomID);

                log(roomID, `user disconnected from room : ${userID}`);
                logger.info(`there are ${Object.keys(getRoomList()).length} rooms`);
            }
        });
    });
}
