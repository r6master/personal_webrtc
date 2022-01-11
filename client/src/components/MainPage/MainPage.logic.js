let url = window.location.href;

export function extractUrlParameter(name) {
    name = name.replace(/[\[\]]/g, '\\$&');
    let regex = new RegExp('[?&]' + name + '(=([^&#]*)|&|#|$)'), results = regex.exec(url);
    if (!results)
        return null;
    if (!results[2])
        return '';
    return decodeURIComponent(results[2].replace(/\+/g, ' '));
  }

  export function makeUrlParams(option,space) {
    let password = '';
    
    if(space.current.password) {
      password = `&pass=${space.current.password}`;
    }
  
    if(!option || option.length === 0) {
      option = ``;
    }
  
    return `?address=${space.current.address}${password}&audio=${true}&video=${true}&autostart=true${option}`;
  }

  export function makeUrl(space) {
    return window.location.protocol + '//' + window.location.host + window.location.pathname + makeUrlParams(null,space);
  }

  export function updateLayout(peerConnections) {
    console.log('_________ ______>')
    console.log('updating layout');
    // update CSS grid based on number of diplayed videos
    var rowHeight = '98vh';
    var colWidth = '98vw';
  
    var numVideos = Object.keys(peerConnections.current).length + 1; // add one to include local video
  
    if (numVideos > 1 && numVideos <= 4) { // 2x2 grid
      rowHeight = '48vh';
      colWidth = '48vw';
    } else if (numVideos > 4) { // 3x3 grid
      rowHeight = '32vh';
      colWidth = '32vw';
    }
  
    document.documentElement.style.setProperty(`--rowHeight`, rowHeight);
    document.documentElement.style.setProperty(`--colWidth`, colWidth);
  }

  export function makeLabel(label) {
    var vidLabel = document.createElement('div');
    vidLabel.appendChild(document.createTextNode(label));
    vidLabel.setAttribute('class', 'videoLabel');
    return vidLabel;
  }