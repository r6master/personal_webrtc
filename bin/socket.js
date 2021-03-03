var socketIO = require('socket.io');
var os = require('os');

var io

const MAX_CLIENT = 2

module.exports.listen = (server) => {
    io = socketIO.listen(server);
    console.log('socket established')

    io.sockets.on('connection', function (socket) {
        console.log('socket connected')

    
        socket.emit('welcome', socket.id);   
    

        function log(room, message) {
            if(room) {
                socket.broadcast.to(room).emit('log', message);
            } else {
                socket.emit('log', array);
            }
            console.log(message);
        }

        socket.on('create', function () {
            const room = socket.id
            log(room, `create room : ${room}`);

            socket.join(room);
            socket.emit('created', room, 1);            
        });

        socket.on('join', function (room) {
            log(room, `joined room : ${room}`);

            var numClients = getClientCount(room)

            log(room, `${room} has ${numClients} clients`);

            if (numClients == 0) {
                socket.join(room);
                socket.emit('created', room, numClients+1);
            } else if (numClients == 1) {
                socket.join(room);
                socket.emit('joined', room, numClients+1);
            } else {
                socket.emit('full', room, numClients);
            }
        });

        socket.on('ready', function (room) {
            log(room, `room is ready : ${room}`);
            var numClients = getClientCount(room);

            socket.broadcast.to(room).emit('ready', numClients);
        });

        socket.on('candidate', function (event) {
            log(event.room, `candidate from user : ${socket.id} -> ${event.candidate}`);
            socket.broadcast.to(event.room).emit('candidate', event);
        });

        socket.on('offer', function (event) {
            log(event.room, `offer from user : ${socket.id}`);
            socket.broadcast.to(event.room).emit('offer', event.sdp);
        });

        socket.on('answer', function (event) {
            log(event.room, `answer from room : ${socket.id}`);
            socket.broadcast.to(event.room).emit('answer', event.sdp);
        });

        function getClientCount(room) {
            var myRoom = io.sockets.adapter.rooms[room] || {
                length: 0
            };
            var numClients = myRoom.length;

            return numClients
        }

    });
}
