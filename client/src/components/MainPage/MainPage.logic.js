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