import React from 'react';

var TrafficGraph = (function() {
    let graphInterval;
  
    function updateBandwidthRestriction(sdp, bandwidth) {
      let modifier = 'AS';
      // if ( adapter.browserDetails.browser === 'firefox' ) {
      //   bandwidth = (bandwidth >>> 0) * 1000;
      //   modifier = 'TIAS';
      // }
      if (sdp.indexOf('b=' + modifier + ':') === -1) {
        // insert b= after c= line.
        sdp = sdp.replace(/c=IN (.*)\r\n/, 'c=IN $1\r\nb=' + modifier + ':' + bandwidth + '\r\n');
      } else {
        sdp = sdp.replace(new RegExp('b=' + modifier + ':.*\r\n'), 'b=' + modifier + ':' + bandwidth + '\r\n');
      }
      return sdp;
    }
    
    function removeBandwidthRestriction(sdp) {
      return sdp.replace(/b=AS:.*\r\n/, '').replace(/b=TIAS:.*\r\n/, '');
    }
    
    // Return a number between 0 and maxValue based on the input number,
    // so that the output changes smoothly up and down.
    function triangle(number, maxValue) {
      const modulus = (maxValue + 1) * 2;
      return Math.abs(number % modulus - maxValue);
    }
    
    function syntheticVideoStream({width = 640, height = 480, signal} = {}) {
      const canvas = Object.assign(
          document.createElement('canvas'), {width, height}
      );
      const ctx = canvas.getContext('2d');
      const stream = canvas.captureStream();
    
      let count = 0;
      setInterval(() => {
        // Use relatively-prime multipliers to get a color roll
        const r = triangle(count*2, 255);
        const g = triangle(count*3, 255);
        const b = triangle(count*5, 255);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        count += 1;
        const boxSize=80;
        ctx.fillRect(0, 0, width, height);
        // Add some bouncing boxes in contrast color to add a little more noise.
        const rContrast = (r + 128)%256;
        const gContrast = (g + 128)%256;
        const bContrast = (b + 128)%256;
        ctx.fillStyle = `rgb(${rContrast}, ${gContrast}, ${bContrast})`;
        const xpos = triangle(count*5, width - boxSize);
        const ypos = triangle(count*7, height - boxSize);
        ctx.fillRect(xpos, ypos, boxSize, boxSize);
        const xpos2 = triangle(count*11, width - boxSize);
        const ypos2 = triangle(count*13, height - boxSize);
        ctx.fillRect(xpos2, ypos2, boxSize, boxSize);
        // If signal is set (0-255), add a constant-color box of that luminance to
        // the video frame at coordinates 20 to 60 in both X and Y direction.
        // (big enough to avoid color bleed from surrounding video in some codecs,
        // for more stable tests).
        if (signal != undefined) {
          ctx.fillStyle = `rgb(${signal}, ${signal}, ${signal})`;
          ctx.fillRect(20, 20, 40, 40);
        }
      }, 100);
      return stream;
    }
  
    function doInterval(pc) {
      // query getStats every second
      graphInterval = setInterval(() => {
        if (!pc) {
          return;
        }
        const sender = pc.getSenders()[0];
        if (!sender) {
          return;
        }
        sender.getStats().then(res => {
          res.forEach(report => {
            let bytes;
            let headerBytes;
            let packets;
            if (report.type === 'outbound-rtp') {
              if (report.isRemote) {
                return;
              }
              const now = report.timestamp;
              bytes = report.bytesSent;
              headerBytes = report.headerBytesSent;
  
              packets = report.packetsSent;
              if (lastResult && lastResult.has(report.id)) {
                // calculate bitrate
                const bitrate = 8 * (bytes - lastResult.get(report.id).bytesSent) /
                  (now - lastResult.get(report.id).timestamp);
                const headerrate = 8 * (headerBytes - lastResult.get(report.id).headerBytesSent) /
                  (now - lastResult.get(report.id).timestamp);
  
                // append to chart
                bitrateSeries.addPoint(now, bitrate);
                headerrateSeries.addPoint(now, headerrate);
                bitrateGraph.setDataSeries([bitrateSeries, headerrateSeries]);
                bitrateGraph.updateEndDate();
  
                // calculate number of packets and append to chart
                packetSeries.addPoint(now, packets -
                  lastResult.get(report.id).packetsSent);
                packetGraph.setDataSeries([packetSeries]);
                packetGraph.updateEndDate();
              }
            }
          });
          lastResult = res;
        });
      }, 1000);
    };
  
    function getGraphInterval() {
      return graphInterval;
    }
  
    return {
      getGraphInterval,
      doInterval,
      syntheticVideoStream,
      removeBandwidthRestriction,
      updateBandwidthRestriction
    }
  })();

function Graph(props) {
    return (
        <section className="graph">
          <div id="bitrateGraph">
            <div>Bitrate</div>
            <canvas id="bitrateCanvas"></canvas>
          </div>
          <div id="packetGraph">
            <div>Packets sent per second</div>
            <canvas id="packetCanvas"></canvas>
          </div>
        </section>
    );
}

export default Graph;