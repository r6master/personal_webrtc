var socketIO = require('socket.io');
const { v4: uuidv4 } = require('uuid');

var io;
const rooms = {};
const MAX_CLIENT = 2;
const MAX_ROOM_ADDRESS = 4;

const CREATE_ROOM = 0;
const JOIN_ROOM = 1;
const DISCONNECT_ROOM = 2;
const UPDATE_ROOM_NAME = 3;
const UPDATE_USER_NAME = 4;

module.exports.listen = (server) => {
    /* SOCKET EMIT options
    io.sockets.in(ROOM).emit() : It broadcasts the data to all the socket clients which are connected to the room
    io.sockets.to(ROOM).emit() : it broadcasts the data to all the socket clients
    socket.broadcast.to(ROOM).emit() : Broadcast to room except the sender
    io.sockets.emit() : Send message to all
    */
    io = socketIO.listen(server);
    console.log('socket established')

    io.sockets.on('connection', (socket)=> {
        console.log(`socket connected : ${socket.id}`)    
        socket.emit('welcome', socket.id);

        function log(room, message) {
            if(room) {
                socket.broadcast.to(room).emit('log', message);
            } else {
                socket.emit('log', array);
            }
            console.log(message);
        }

        function generateRandomKey() {
            var result = "";
            for (var i = 0; i < MAX_ROOM_ADDRESS; i++) {
                result += String.fromCharCode(65 + Math.round(Math.random() * 25));
            }
            return result;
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
                    var room = roomInfo.name
                    var host = userInfo
    
                    rooms[roomInfo.id] = {name:room};
                    rooms[roomInfo.id]['host'] = host;
                } else if (type == JOIN_ROOM) {
                    //param : roomID, guestID, guestName
                    var guest = userInfo;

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
                    console.log(rooms);
                } else if (type == UPDATE_USER_NAME) {
                    //param : roomID, userID, guestName
                    if (rooms[roomInfo.id]) {
                        if (rooms[roomInfo.id].host.id == userInfo.id) {
                            rooms[roomInfo.id].host.name = userInfo.name;
                        } else if (rooms[roomInfo.id].guest.id == userInfo.id) {
                            rooms[roomInfo.id].guest.name = userInfo.name;
                        }
                    }
                    console.log(rooms);
                }
            }
        }

        function getRoomList() {
            return rooms
        }

        function getRoomInfo(roomID) {
            if (rooms[roomID]) {
                var room = rooms[roomID];
                var roomInfo = {}
    
    
                roomInfo['id'] = roomID;
                roomInfo['name'] = room.name;
    
                return roomInfo;
            } else {
                return null;
            }
        }

        function getUsersInfo(roomID) {
            if (rooms[roomID]) {
                var room = rooms[roomID];
                var usersInfo = {}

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
            var numClients = 0;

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
            var value

            if (value == null || value.length == 0) {
                value = alternativeValue
            }

            return value
        }

        function createRoom(socket, roomInfo, userInfo) {
            var userID = validateInput(userInfo.id, socket.id);
            var roomName = validateInput(roomInfo.name, `${userID}'s room`);

            // remapping info
            roomInfo['name'] = roomName;
            userInfo.id = userID

            // udpate room status
            updateRoomInfo(CREATE_ROOM, roomInfo, userInfo);

            // socket setting
            socket.roomUUID = roomInfo.id
            socket.join(roomInfo.id);
            socket.emit('created', {roomInfo, usersInfo:getUsersInfo(roomInfo.id)});

            log(roomInfo.id, `${userInfo.name} created a room : ${roomInfo.id}`);
        }

        function joinRoom(socket, roomInfo, userInfo) {
            var userID = validateInput(userInfo.id, socket.id);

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


        // event handling
        socket.on('requestRoomList', ()=> {
            socket.emit('roomList', getRoomList()); 
        });

        socket.on('create', (roomInfo, userInfo)=> {
            var roomID = generateRandomKey();//uuidv4();
    
            roomInfo.id = roomID

            // create a room
            createRoom(socket, roomInfo, userInfo);
        });

        socket.on('join', (roomInfo, userInfo)=> {
            //get current user number
            var numClients = getClientCount(roomInfo.id);
            
            if (numClients == 0) {
                createRoom(socket, {id:roomInfo.id, name:null}, userInfo);
            } else if (numClients < MAX_CLIENT) {
                roomInfo = getRoomInfo(roomInfo.id);

                joinRoom(socket, roomInfo, userInfo);
            } else {
                socket.emit('full', {roomInfo, usersInfo:getUsersInfo(roomInfo.id)});
            }
        });

        socket.on('ready', (roomID)=> {
            socket.broadcast.to(roomID).emit('ready', {roomInfo:getRoomInfo(roomID), usersInfo:getUsersInfo(roomID)});

            log(roomID, `room is ready : ${roomID}`);
        });

        socket.on('candidate', (event)=> {
            log(event.room, `candidate from user : ${socket.id} -> ${event.candidate}`);
            socket.broadcast.to(event.room).emit('candidate', event);
        });

        socket.on('offer', (event)=> {
            log(event.room, `offer from user : ${socket.id}`);
            socket.broadcast.to(event.room).emit('offer', event.sdp);
        });

        socket.on('answer', (event)=> {
            log(event.room, `answer from room : ${socket.id}`);
            socket.broadcast.to(event.room).emit('answer', event.sdp);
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
                console.log(`there are ${Object.keys(getRoomList()).length} rooms`);
            }
        });

        socket.on('disconnect', (event)=> {
            if (socket.roomUUID) {
                var roomID = socket.roomUUID;
                var userID = socket.id;

                // leave room
                updateRoomInfo(DISCONNECT_ROOM, {id:roomID}, {id:userID});

                socket.broadcast.to(roomID).emit('left', {roomInfo:getRoomInfo(roomID), usersInfo:getUsersInfo(roomID)});
                socket.leave(roomID);

                log(roomID, `user disconnected from room : ${userID}`);
                console.log(`there are ${Object.keys(getRoomList()).length} rooms`);
            }
        });
    });
}
