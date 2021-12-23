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
                socketID
                statusPc,
                statusIce,
                statusConnection
            }
        ]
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

function signalRuleGenerator(type, address, newUser) {
    try {
        let signalRules = [];
        let space = spaces[address];
        let users = space.users.map(user=>user.id);

        if (type == 'pc') {
            // rule1. new user에게 요청 -> 기존 user 모두에게 전송
            // rule2. 기존 user에게 요청 -> new user 에게 전송
            for (let i=0; i<users.length; i++) {
                let user = users[i];

                if (user != newUser) {
                    let rule1 = {};
                    
                    rule1['from'] = newUser;
                    rule1['to'] = user;

                    signalRules.push(rule1);

                    let rule2 = {};
                    rule2['from'] = user;
                    rule2['to'] = newUser;

                    signalRules.push(rule2);
                }
            }
        } else if(type == 'offer') {
            // rule. new user에게 요청->기존 user 모두에게 전송
            for (let i=0; i<users.length; i++) {
                let user = users[i];

                if (user != newUser) {
                    let rule = {};
                    rule['from'] = newUser;
                    rule['to'] = user;

                    signalRules.push(rule);
                }
            }
        }

        return signalRules;
    } catch(e) {
        throw new Error(e.message);
    }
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

function updateSpace(type, address, userID, socketID) {
    try {
        if (spaces[address] == undefined) {
            spaces[address] = {};
            spaces[address].users = [];
            
            logger.info(`space(${address}) is created by ${userID}, total ${Object.keys(spaces).length} spaces`);
        }

        if (type == JOIN_SPACE) {
            if (checkSpaceAvailablity(address)) {
                let user = {};
                user.id = userID;
                user.socketID = socketID;
                user.statusPc = null;
                user.statusIce = null;
                user.statusConnection = null;

                //add user to space
                spaces[address].users.push(user);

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

        if(!user.statusPc) user['statusPc'] = null;
        if(!user.statusIce) user['statusIce'] = null;
        if(!user.statusConnection) user['statusConnection'] = null;
    
        if (user) {
            if (type == 'pc') {
                user['statusPc'] = status;
            } else if (type == 'ice') {
                user['statusIce'] = status;
            } else if (type == 'connection') {
                user['statusConnection'] = status;
            }
        }

        return spaces[address].users;
    } catch (e) {
        logger.error(e.message);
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

            emitSocket(customTopic, address, message, null);

            logger.info(message);
        }

        function emitSocket(topic, address, data, targetID) {
            if(targetID) {
                // check if the target is me
                if(targetID == socket.id) {
                    // send to me
                    socket.emit(topic, data);
                } else {
                    // send to specific user
                    socket.to(targetID).emit(topic, data);
                }
            } else {
                // send to others
                socket.to(address).emit(topic, data);
                // send to me
                socket.emit(topic, data);
            }
        }

        // event handling
        socket.on('requestspaceList', ()=> {
            emitSocket('space_list', socket.address, getSpaceList(), null);
        });

        socket.on('join', (data)=> {
            // validate address (from HUB : address exists, from rtcTest : no address yet)
            let spaceAddress;
            let userID;

            // check if the information is passed from another system
            if (data && data.address) {
                spaceAddress = data.address
            } else {
                spaceAddress = generateRandomKey();
            }

            if (data && data.userID) {
                userID = data.userID
            } else {
                userID = socket.id;
            }

            try {   
                // update space state
                updateSpace(JOIN_SPACE, spaceAddress, userID, socket.id);

                // join socket room for the space
                if(!socket.spaceAddress) {
                    socket.join(spaceAddress);
                    
                    //set spaced address
                    socket.spaceAddress = spaceAddress;
                    socket.userID = userID;
                }

                //notify join to user
                emitSocket('join', spaceAddress, {address: spaceAddress, userID}, userID);
            } catch (e) {
                log(spaceAddress, e.message, e.type ?? null);
            }
        });

        socket.on('check_ready', (data)=> {
            try {
                let address = data.address;
                let userID = socket.userID;

                // check if the space is ready
                if(checkSpaceReady(address)) {
                    // request peer connection
                    let pcRules = signalRuleGenerator('pc', address, userID);
                    pcRules.map(rule=>{
                        // notify join to specific target
                        emitSocket('request_pc', address, {from:rule.from, to:rule.to}, rule.from);
                    })

                    // request offer
                    let offerRules = signalRuleGenerator('offer', address, userID);
                    offerRules.map(rule=>{
                        // notify join to new user(me)
                        emitSocket('request_offer', address, {from:rule.from, to:rule.to}, userID);
                    })
                }
            } catch (e) {
                log(address, e.message, e.type ?? null);
            }
        });

        socket.on('candidate', (event)=> {
            let from = event.from;
            let to = event.to;
            let address = event.address;

            emitSocket('candidate', address, event, to);
        });

        socket.on('offer', (event)=> {
            /* sending offer
            from : new user
            to : existing user
            */
            let from = event.from;
            let to = event.to;
            let sdp = event.sdp;
            let address = event.address;

            emitSocket('offer', address, {sdp, from, to}, to);
            
            log(event.space, `received offer from user : ${from}`);         
        });

        socket.on('answer', (event)=> {
            /* sending offer
            from : existing user
            to : new user
            */
            let from = event.from;
            let to = event.to;
            let sdp = event.sdp;
            let address = event.address;

            emitSocket('answer', address, {sdp, from, to}, to);
            
            log(event.space, `received answer from user : ${from}`);
        });

        socket.on('leave', (address, userID)=> {
            if(address) {
                // leave space
                handleLeave(address, userID);

                //send to others
                emitSocket('leave', address, {address, userID}, null);              
                
                socket.leave(address);
                socket.spaceAddress = null;
                socket.userID = null;

                log(address, `user(${userID}) left space(${address})`);
            }
        });

        socket.on('status', (event)=> {
            let address = event.address;
            let userID = event.userID;
            let type = event.type;
            let status = event.status;
            
            let userStatus = updateUserStatus(address, userID, type, status);

            emitSocket('status', address, userStatus, null);
            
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
                emitSocket('leave', address, {address, userID}, null);
            })

            logger.info(`user(${userID}) disconnected`)
            
        });
    });
}
