const { LoopDetected } = require('http-errors');
const {
    Server
} = require("socket.io");
const io = new Server();
const config = require('../config/config');
const logger = require('./utils/logger')('socket.js');
require("events").captureRejections = true;

let spaces = {};
/*
spaces = {
    space: {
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

function signalRuleGenerator(type, spaceID, newUser) {
    try {
        let signalRules = [];
        let space = spaces[spaceID];
        let users = space.users.map(user=>user.id);
        if (type == 'pc') {
            // rule1. new user(target)에게 요청 -> 기존 user(other) 모두에게 전송
            // rule2. 기존 user(other)에게 요청 -> new user(target) 에게 전송
            for (let i=0; i<users.length; i++) {
                let user = users[i];

                if (user != newUser) {
                    let rule1 = {};
                    
                    rule1['target'] = newUser;
                    rule1['other'] = user;

                    signalRules.push({type:'rule1', data: rule1});

                    let rule2 = {};
                    rule2['target'] = user;
                    rule2['other'] = newUser;

                    signalRules.push({type:'rule2', data: rule2});
                }

            }
        } else if(type == 'offer') {
            // rule. new user(target)에게 요청->기존 user(other) 모두에게 전송
            for (let i=0; i<users.length; i++) {
                let user = users[i];

                if (user != newUser) {
                    let rule = {};
                    rule['target'] = newUser;
                    rule['other'] = user;

                    signalRules.push(rule);
                }
            }
        }

        return signalRules;
    } catch(e) {
        throw new Error(e.message);
    }
}

function checkSpaceAvailablity(spaceID) {
    if (spaces[spaceID].users.length < config.RTC_MAX_CLIENT) {
        return true;
    } else {
        let error = new Error('space is full');
        error.type = 'full';
        throw error;
    }
}

function checkSpaceReady(spaceID) {
    if (spaces[spaceID].users.length >= config.RTC_MIN_CLIENT) {
        logger.info(`space is ready : ${spaceID}`);
        return true;
    } else {
        return false
    }
}

function handleLeave(spaceID, userID) {
    let handledSpaceID = [];
    if (userID) {
        if (spaceID && spaces[spaceID]) {
            //remove user from the space
            spaces[spaceID].users = spaces[spaceID].users.filter(user=>user.id != userID);

            handledSpaceID = [spaceID];
        } else {
            logger.info('system failed to retireve space id, traverse all spaces to handle leaving user');

            //traverse spaces to find the space id
            //FIX ME : THIS WILL CONSUILE RESOURCES, NEED TO ENHANCE LOGIC
            let spaceID = Object.keys(spaces);
            
            for (let i=0; i<spaceID.length; i++) {
                let tmpID = spaceID[i];
                let users = spaces[tmpID].users;
    
                if (users.findIndex(user=>user.id == userID) > 0) {
                    spaces[tmpID].users = spaces[tmpID].users.filter(user=>user.id != userID);
                    handledSpaceID.push(tmpID);
                }
            }
        }
    
        // space destruction
        if (spaces[spaceID] && spaces[spaceID].users.length == 0) {
            delete spaces[spaceID];
            logger.info(`space(${spaceID}) is deleted`);
        }
    } else {
        logger.error('can not handle user leaving, user id is not provided');
    }

    return handledSpaceID;
}

function updateSpace(type, spaceID, userID, socketID) {
    try {
        if (spaces[spaceID] == undefined) {
            spaces[spaceID] = {};
            spaces[spaceID].users = [];
            
            logger.info(`space(${spaceID}) is created by ${userID}, total ${Object.keys(spaces).length} spaces`);
        }

        if (type == JOIN_SPACE) {
            if (checkSpaceAvailablity(spaceID)) {
                let user = {};
                user.id = userID;
                user.socketID = socketID;
                user.statusPc = null;
                user.statusIce = null;
                user.statusConnection = null;

                //add user to space
                spaces[spaceID].users.push(user);
                // logger.info('user:',user)
        
                logger.info(`user(${userID}) joined a space(${spaceID})`);
            }
        } else if (type == LEAVE_SPACE) {
            handleLeave(spaceID, userID);
        }
    } catch (e) {
        throw new Error(e.message);
    }
}

function updateUserStatus(spaceID, userID, type, status) {
    try {
        //find user node
        let [user] = spaces[spaceID].users.filter(user=>{if(user.id == userID) return user});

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

        return spaces[spaceID].users;
    } catch (e) {
        logger.error(e.message);
    }
}

function extractUserList(spaceID) {
    let users = spaces[spaceID].users;

    if (users) {
        return users.map(user=>user.id);
    } else {
        return null;
    }

}

function getSpaceList() {
    return spaces.map(space=>space.spaceID);
}

module.exports.listen = (server) => {
    /* SOCKET EMIT options
    io.sockets.in(space).emit() : It broadcasts the data to all the socket clients which are connected to the space
    io.sockets.to(space).emit() : it broadcasts the data to all the socket clients
    socket.broadcast.to(space).emit() : Broadcast to space except the sender
    io.sockets.emit() : Send message to all
    */

    // added cors option to connect with react 
    io.attach(server,{cors:{origin:'*'}});
    logger.info('socket established');

    io.on('connection', (socket)=> {
        logger.info(`socket connected : ${socket.id}`);

        function log(spaceID, message, topic) {
            let customTopic;

            if (topic) {
                customTopic = topic
            } else {
                customTopic = 'log'
            }

            emitSocket(customTopic, spaceID, message, null);

            logger.info(message);
        }

        function emitSocket(topic, spaceID, data, targetID) {
            if(targetID) {
                // check if the target is me
                if(targetID == socket.id) {
                    // send to me
                    io.sockets.in(socket.id).emit(topic, data);
                } else {
                    const socketID = spaces[spaceID].users.find(element=>element.id === targetID).socketID;
                    // send to specific user
                    io.in(socketID).emit(topic, data);
                }
            } else {
                // send to others
                io.sockets.in(spaceID).emit(topic, data);
                // send to me
                io.in(socket.id).emit(topic, data);
            }
        }

        // event handling
        socket.on('requestspaceList', ()=> {
            emitSocket('space_list', socket.address, getSpaceList(), null);
        });

        socket.on('join', (data)=> {
            // validate address (from HUB : address exists, from rtcTest : no address yet)
            let spaceID;
            let userID;

            // check if the information is passed from another system
            if (data && data.spaceID) {
                spaceID = data.spaceID
            } else {
                spaceID = generateRandomKey();
            }

            if (data && data.userID) {
                userID = data.userID
            } else {
                userID = socket.id;
            }

            try {   
                // update space state
                updateSpace(JOIN_SPACE, spaceID, userID, socket.id);

                // join socket room for the space
                if(!socket.spaceID) {
                    socket.join(spaceID);
                    
                    //set spaced spaceID
                    socket.spaceID = spaceID;
                    socket.userID = userID;
                }

                //notify join to user
                emitSocket('joined', spaceID, {spaceID: spaceID, userID}, userID);
            } catch (e) {
                log(spaceID, e.message, e.type ?? null);
            }
        });

        socket.on('check_ready', (data)=> {
            try {
                let spaceID = data.spaceID;
                let userID = socket.userID;

                // check if the space is ready
                if(checkSpaceReady(spaceID)) {
                    // request peer connection
                    let pcRules = signalRuleGenerator('pc', spaceID, userID);
                    pcRules.map(rule=>{
                        let target = null;
                        if(rule.type === 'rule1'){
                            target = rule.other;
                        }
                        else{
                            target = rule.target;
                        }
                        // notify join to specific target
                        emitSocket('request_pc', spaceID, rule.data, target);
                    })

                    // request offer
                    let offerRules = signalRuleGenerator('offer', spaceID, userID);
                    offerRules.map(rule=>{
                        // notify join to new user(me)
                        emitSocket('request_offer', spaceID, {target:rule.target, other:rule.other}, userID);
                    })
                }
            } catch (e) {
                log(spaceID, e.message, e.type ?? null);
            }
        });

        socket.on('relay_candidate', (event)=> {
            let other = event.target;
            let target = event.other;

            emitSocket('relay_candidate', socket.spaceID, {...event, other: other, target:target}, target);
        });

        socket.on('relay_offer', (event)=> {
            /* sending offer
            target : new user
            other : existing user
            */
            let target = event.other;
            let other = event.target;
            let sdp = event.sdp;
            let address = event.address;

            emitSocket('relay_offer', socket.spaceID, {sdp, target, other}, target);
            
            log(event.space, `received offer from user : ${target}`);         
        });

        socket.on('relay_answer', (event)=> {
            /* sending offer
            other : existing user
            target : new user
            */
            let other = event.target;
            let target = event.other;
            let sdp = event.sdp;
            let address = event.address;

            emitSocket('relay_answer', socket.spaceID, {sdp, other, target}, target);
            
            log(event.space, `received answer from user : ${other}`);
        });

        socket.on('leave', (spaceID, userID)=> {
            if(spaceID) {
                // leave space
                handleLeave(spaceID, userID);

                //send to others
                emitSocket('leave', spaceID, {spaceID, userID}, null);              
                
                socket.leave(spaceID);
                socket.spaceID = null;
                socket.userID = null;

                log(spaceID, `user(${userID}) left space(${spaceID})`);
            }
        });

        socket.on('status', (event)=> {
            let spaceID = event.spaceID;
            let userID = event.userID;
            let type = event.type;
            let status = event.status;
            let userStatus = updateUserStatus(spaceID, userID, type, status);
            emitSocket('status', spaceID, userStatus, null);
            
            socket.emit('status', userStatus);
        });

        socket.on('disconnect', (event)=> {
            let spaceID = socket.spaceID;
            let userID = socket.id;

            if (spaceID) {
                socket.leave(spaceID);
                socket.spaceID = null;
            }

            let spaceIDList = handleLeave(spaceID, userID);

            
            spaceIDList.map(spaceID=>{
                emitSocket('leave', spaceID, {spaceID, userID}, null);
            })

            logger.info(`user(${userID}) disconnected`)
            
        });
    });
}
