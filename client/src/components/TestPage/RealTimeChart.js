import React from 'react';
import 'chartjs-adapter-luxon';
import { Line } from 'react-chartjs-2';
import StreamingPlugin from 'chartjs-plugin-streaming';
import Chart from 'chart.js/auto' 
import moment from 'moment';

Chart.register(...StreamingPlugin);

const data = {
    datasets: [{
      label: 'Dataset 1',
      backgroundColor: 'rgba(255, 99, 132, 0.5)',
      borderColor: 'rgb(255, 99, 132)',
      borderDash: [8, 4],
      fill: true,
      data: []
    }, {
      label: 'Dataset 2',
      backgroundColor: 'rgba(54, 162, 235, 0.5)',
      borderColor: 'rgb(54, 162, 235)',
      cubicInterpolationMode: 'monotone',
      fill: true,
      data: []
    }]
  }

  const options= {
    scales: {
      x: {
        type: 'realtime',
        realtime: {
          delay: 2000,
          onRefresh: chart => {
            chart.data.datasets.forEach(dataset => {
              dataset.data.push({
                x: Date.now(),
                y: Math.random()
              });
            });
          }
        }
      }
    },
    responsive:false
  }

function RealTimeChart(props) {
    return (
        <Line
        height={200}
        width={500}
        data={data}
        options={options}
      />
    );
}

export default RealTimeChart;