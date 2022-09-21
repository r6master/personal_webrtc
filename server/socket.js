const e = require("express");
const { Server } = require("socket.io");
const io = new Server();
const config = require("../config/config");
const logger = require("./utils/logger")("socket.js");
require("events").captureRejections = true;

/*
spaces = {
    spaceID: {
        uesrID:
        {
            socketID,
            peerConnection : BOOL,
            usingTURN : BOOL
        }
    }
}
*/

let spaces = {};
let spacesStatus = [];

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

function signalRuleGenerator(type, spaceID, newUserID) {
  try {
    let signalRules = [];

    if (type == "pc") {
      // rule1. new user(target)에게 요청 -> 기존 user(other) 모두에게 전송 하도록
      // rule2. 기존 user(other)에게 요청 -> new user(target) 에게 전송 하도록
      for (const userID in spaces[spaceID]) {
        if (userID != newUserID) {
          let rule1 = {};

          rule1["target"] = newUserID;
          rule1["other"] = userID;

          signalRules.push({ type: "rule1", data: rule1 });

          let rule2 = {};
          rule2["target"] = userID;
          rule2["other"] = newUserID;

          signalRules.push({ type: "rule2", data: rule2 });
        }
      }
    } else if (type == "offer") {
      // rule. new user(target)에게 요청->기존 user(other) 모두에게 전송
      for (const userID in spaces[spaceID]) {
        if (userID != newUserID) {
          let rule = {};
          rule["target"] = newUserID;
          rule["other"] = userID;

          signalRules.push(rule);
        }
      }
    }

    return signalRules;
  } catch (e) {
    throw new Error(e.message);
  }
}

function reconnectRuleGenerator(type, requestUserID, targetIDList) {
  try {
    let signalRules = [];

    if (type == "pc") {
      // rule1. request user(target)에게 요청 -> target user(other) 모두에게 전송 하도록
      // rule2. target user(other)에게 요청 -> request user(target) 에게 전송 하도록

      targetIDList.forEach((userID) => {
        let rule1 = {};
        rule1["target"] = requestUserID;
        rule1["other"] = userID;

        signalRules.push({ type: "rule1", data: rule1 });

        let rule2 = {};
        rule2["target"] = userID;
        rule2["other"] = requestUserID;

        signalRules.push({ type: "rule2", data: rule2 });
      });
    } else if (type == "offer") {
      // rule. request user(target)에게 요청->target user(other)에게 전송
      targetIDList.forEach((userID) => {
        let rule = {};
        rule["target"] = requestUserID;
        rule["other"] = userID;

        signalRules.push(rule);
      });
    }

    return signalRules;
  } catch (e) {
    throw new Error(e.message);
  }
}

function checkSpaceAvailablity(spaceID) {
  if (Object.keys(spaces[spaceID]).length < config.RTC_MAX_CLIENT) {
    return true;
  } else {
    let error = new Error(`${spaceID} : space is full`);
    error.type = "full";
    throw error;
  }
}

function checkSpaceReady(spaceID) {
  if (Object.keys(spaces[spaceID]).length >= config.RTC_MIN_CLIENT) {
    logger.info(
      `${spaceID} : space is ready, ${
        Object.keys(spaces[spaceID]).length
      } users`
    );
    return true;
  } else {
    return false;
  }
}

function handleLeave(spaceID, userID) {
  let handledSpaceID = [];
  if (userID) {
    if (spaceID && spaces[spaceID]) {
      //remove user from the space
      delete spaces[spaceID][userID];

      handledSpaceID = [spaceID];
    } else {
      logger.info(
        "system failed to retireve space id, traverse all spaces to handle leaving user"
      );

      //traverse spaces to find the space id
      //FIX ME : THIS WILL CONSUILE RESOURCES, NEED TO ENHANCE LOGIC
      for (const tmpSpaceID in spaces) {
        if (spaces[tmpSpaceID][userID] != undefined) {
          delete spaces[tmpSpaceID][userID];
          handledSpaceID.push(tmtmpSpaceIDpID);
        }
      }
    }

    logger.info(
      `${spaceID} : user(${userID}) left space, ${
        Object.keys(spaces[spaceID]).length
      } remaining`
    );

    // space destruction
    if (spaces[spaceID] && Object.keys(spaces[spaceID]).length == 0) {
      console.log(spacesStatus, "===");
      const filteredSpaces = spacesStatus.filter(
        (space) => space.spaceID != spaceID
      );
      console.log(filteredSpaces);
      spacesStatus = filteredSpaces;
      console.log(spacesStatus, "===>>");

      delete spaces[spaceID];
      logger.info(`${spaceID} : space deleted`);
      updateSpaceList();
      // console.log("deleted", spacesStatus, filteredSpaces);
    }
  } else {
    logger.error(
      `${spaceID} : can not handle user leaving, user id is not provided`
    );
  }

  return handledSpaceID;
}

function updateSpace(type, spaceID, userID, socketID) {
  try {
    if (spaces[spaceID] == undefined) {
      spaces[spaceID] = {};

      logger.info(
        `${spaceID} : space is created by ${userID}, total ${
          Object.keys(spaces).length
        } spaces`
      );
    }

    if (type == JOIN_SPACE) {
      let user = {};
      user.socketID = socketID;
      user.peerConnection = false;
      user.usingTURN = false;
      spaces[spaceID][userID] = user;
      logger.info(`${spaceID} : user(${userID}) joined space`);
    } else if (type == LEAVE_SPACE) {
      handleLeave(spaceID, userID);
    }
  } catch (e) {
    throw new Error(e.message);
  }
}

function updateUserStatus(spaceID, userID, status) {
  try {
    if (status) {
      const oldStatus = JSON.stringify({ ...spaces[spaceID][userID], userID });

      if (status.peerConnection != null) {
        spaces[spaceID][userID]["peerConnection"] = status.peerConnection;
      }
      if (status.usingTURN != null) {
        spaces[spaceID][userID]["usingTURN"] = status.usingTURN;
      }

      if (status.dataChannel != null) {
        spaces[spaceID][userID]["dataChannel"] = status.dataChannel;
      }

      const newStatus = JSON.stringify({ ...spaces[spaceID][userID], userID });

      if (oldStatus != newStatus) {
        logger.debug(
          `connection status update (${spaceID} | ${userID}) : PC->${spaces[spaceID][userID].peerConnection}, Data->${spaces[spaceID][userID].dataChannel}, Turn->${spaces[spaceID][userID].usingTURN}`
        );
        return { ...spaces[spaceID][userID], userID };
      } else {
        return null;
      }
    } else {
      delete spaces[spaceID][userID];
    }
  } catch (e) {
    if (spaces[spaceID] != undefined && spaces[spaceID][userID] != undefined) {
      logger.error(e.message);
    }
  }
}

function extractUserList(spaceID) {
  return Object.keys(spaces[spaceID]);
}

function getSpaceList() {
  // return Object.keys(spaces);
  // return spaces;
  return spacesStatus;
}

function findSpace(spaceID) {
  return spacesStatus.find((space) => space["spaceID"] === spaceID);
}

function updateSpaceList() {
  io.sockets.emit("update_space_list", getSpaceList());
}

module.exports.listen = (server) => {
  /* SOCKET EMIT options
    io.sockets.in(space).emit() : It broadcasts the data to all the socket clients which are connected to the space
    io.sockets.to(space).emit() : it broadcasts the data to all the socket clients
    socket.broadcast.to(space).emit() : Broadcast to space except the sender
    io.sockets.emit() : Send message to all
    */

  // added cors option to connect with react
  io.attach(server, { path: "/socket.io", cors: { origin: "*" } });
  logger.info("socket established");

  io.on("connection", (socket) => {
    logger.info(`socket connected : ${socket.id}`);

    function log(spaceID, message, topic) {
      let customTopic;

      if (topic) {
        customTopic = topic;
      } else {
        customTopic = "log";
      }

      emitSocket(customTopic, spaceID, message, null);

      logger.info(`${spaceID} : ${message}`);
    }

    function emitSocket(topic, spaceID, data, targetID) {
      if (targetID) {
        // check if the target is me
        if (targetID == socket.id) {
          // send to me
          io.sockets.in(socket.id).emit(topic, data);
        } else {
          const socketID = spaces[spaceID][targetID].socketID;
          // send to specific user
          io.in(socketID).emit(topic, data);
        }
      } else {
        // send to all
        io.sockets.in(spaceID).emit(topic, data);
        // send to me
        // io.in(socket.id).emit(topic, data);
      }
    }

    // event handling
    socket.on("request_space_list", (spaceAddress) => {
      emitSocket("space_list", spaceAddress.spaceID, getSpaceList(), null);
    });

    socket.on("join", (data) => {
      // validate address (from HUB : address exists, from rtcTest : no address yet)
      let spaceID;
      let userID;

      // check if the information is passed from another system
      if (data && data.spaceID) {
        spaceID = data.spaceID;
      } else {
        spaceID = generateRandomKey();
      }

      if (data && data.userID) {
        userID = data.userID;
      } else {
        userID = socket.id;
      }

      try {
        // update space state
        updateSpace(JOIN_SPACE, spaceID, userID, socket.id);

        // join socket room for the space
        if (!socket.spaceID) {
          socket.join(spaceID);

          //set spaced spaceID
          socket.spaceID = spaceID;
          socket.userID = userID;
        }

        //notify join to user

        emitSocket("joined", spaceID, { spaceID: spaceID, userID }, userID);

        const initSpaceInfo = {
          spaceID,
          userInfoList: [
            {
              userID,
              isUsingTurn: false,
              isPeerConnection: false,
              isDataChannel: false,
            },
          ],
        };

        const isSpaceExist = findSpace(spaceID);

        if (!isSpaceExist) {
          spacesStatus.push(initSpaceInfo);
        }

        updateSpaceList();
        console.log(spacesStatus, "join");
      } catch (e) {
        log(spaceID, e.message, e.type ?? null);
      }
    });

    socket.on("check_ready", (data) => {
      try {
        let spaceID = data.spaceID;
        let targetList = data.targetList;
        let userID = socket.userID;

        // check if the space is ready
        if (checkSpaceReady(spaceID)) {
          if (!targetList || targetList.length == 0) {
            logger.info(`spaece is ready, proceed peerconneciton : ${spaceID}`);

            // request peer connection
            let pcRules = signalRuleGenerator("pc", spaceID, userID);
            pcRules.map((rule) => {
              // notify join to specific target
              emitSocket("request_pc", spaceID, rule.data, rule.data.target);
            });

            // request offer
            let offerRules = signalRuleGenerator("offer", spaceID, userID);
            offerRules.map((rule) => {
              // notify join to new user(me)
              emitSocket(
                "request_offer",
                spaceID,
                { target: rule.target, other: rule.other },
                userID
              );
            });
          } else {
            logger.info(
              `reconnection request received, proceed peerconneciton : ${spaceID}`
            );

            // request peer connection
            let pcRules = reconnectRuleGenerator("pc", userID, targetList);
            pcRules.map((rule) => {
              // notify join to specific target
              emitSocket("request_pc", spaceID, rule.data, rule.data.target);
            });

            // request offer
            let offerRules = reconnectRuleGenerator(
              "offer",
              userID,
              targetList
            );
            offerRules.map((rule) => {
              // notify join to new user(me)
              emitSocket(
                "request_offer",
                spaceID,
                { target: rule.target, other: rule.other },
                userID
              );
            });
          }
        }
      } catch (error) {
        log(spaceID, error.message, error.type ?? null);
      }
    });

    socket.on("candidate", (event) => {
      let other = event.target;
      let target = event.other;

      if (event.candidate.search("typ relay") > -1) {
        //turn
        updateUserStatus(socket.spaceID, target, { usingTURN: true });
      }

      emitSocket(
        "relay_candidate",
        socket.spaceID,
        { ...event, other: other, target: target },
        target
      );
      //pc
      // updateUserStatus(socket.spaceID, target, { peerConnection: true });
      updateSpaceList();
    });

    socket.on("offer", (event) => {
      /* sending offer
            target : new user
            other : existing user
            */
      let target = event.other;
      let other = event.target;
      let sdp = event.sdp;
      let type = event.type;

      emitSocket(
        "relay_offer",
        socket.spaceID,
        { sdp, type, target, other },
        target
      );

      log(event.spaceID, `relay offer ${other} -> ${target}`);
    });

    socket.on("answer", (event) => {
      /* sending offer
            other : existing user
            target : new user
            */
      let other = event.target;
      let target = event.other;
      let sdp = event.sdp;
      let type = event.type;

      emitSocket(
        "relay_answer",
        socket.spaceID,
        { sdp, type, other, target },
        target
      );

      log(event.spaceID, `relay answer ${other} -> ${target}`);
    });

    socket.on("leave", (spaceID, userID) => {
      if (spaceID && userID) {
        // leave space
        handleLeave(spaceID, userID);

        //send to others
        emitSocket("leave", spaceID, { spaceID, userID }, null);

        //update status
        updateUserStatus(spaceID, userID, null);

        socket.spaceID = null;
        socket.userID = null;
        socket.leave(spaceID);
        updateSpaceList();
        // console.log(spacesStatus);
      }
    });

    socket.on("space_info", (data) => {
      let userInfoList = [];
      let spaceInfo = {};
      const spaceID = data[1];
      const connectionStatusList = data[0];
      for (const userID in connectionStatusList) {
        userInfoList.push({ userID, ...connectionStatusList[userID] });
      }

      spaceInfo = { spaceID, userInfoList };

      const targetSpace = findSpace(spaceID);

      if (!targetSpace) {
        spacesStatus.push(spaceInfo);
      } else {
        targetSpace["userInfoList"] = userInfoList;
      }
      console.log("***", spacesStatus);
    });

    socket.on("disconnect", (event) => {
      const spaceID = socket.spaceID;
      const userID = socket.userID;

      if (spaceID) {
        socket.spaceID = null;

        if (userID) {
          let spaceIDList = handleLeave(spaceID, userID);

          spaceIDList.map((spaceID) => {
            emitSocket("leave", spaceID, { spaceID, userID }, null);
          });

          //update status
          updateUserStatus(spaceID, userID, null);
          socket.spaceID = null;
          socket.userID = null;

          logger.info(`${spaceID} : user(${userID}) disconnected from space`);
        }
      }
    });
  });
};
