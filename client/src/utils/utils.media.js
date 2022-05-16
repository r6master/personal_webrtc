

import { displayStatus } from "./utils";

/*********************************************
        * MEDIA
*********************************************/

  // Open camera with at least minWidth and minHeight capabilities
  export async function openCamera(cameraId, minWidth, minHeight, maxFrame) {
    const constraints = {
        'audio': true,
        'video': {
            'deviceId': cameraId,
            'width': {'min': minWidth},
            'height': {'min': minHeight},
            'frameRate': {'min': maxFrame},
            }
        }
    return await navigator.mediaDevices.getUserMedia(constraints);
  }

  export async function openScreen() { 
    try {
      return await navigator.mediaDevices.getDisplayMedia({video: true});
    } catch (e) {
      displayStatus('(ERROR)' + e.message);
    }
    
  }

  export async function getConnectedDevices(type) {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter(device => device.kind === type)
  }

  export async function getLocalStream() {
    const cameras = await getConnectedDevices('videoinput');
    if (cameras && cameras.length > 0) {
        const stream = await openCamera(cameras[0].deviceId);
        displayStatus('local stream loaded');
        return stream;
    } else {
      return null;
    }
  }

