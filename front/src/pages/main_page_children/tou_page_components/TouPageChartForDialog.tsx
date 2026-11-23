import { useState, useEffect, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { TimePeriod } from '../../../interfaces';
import { Box, Typography } from '@mui/material';
import WbSunnyOutlinedIcon from '@mui/icons-material/WbSunnyOutlined';
import AcUnitOutlinedIcon from '@mui/icons-material/AcUnitOutlined';

interface TouPageChartForDialogProps {
  perDateData: TimePeriod[] | undefined;
  day: 'SSA' | 'SN' | 'SSU' | 'NN' | 'NSA' | 'NSU' | '';
}

const convertTime = (time: number): string => {
  const hours = Math.floor(time / 100);
  const minutes = time % 100;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
};

const chartTitle = {
  SSA: '夏季週六電價',
  SN: '夏季平日電價',
  SSU: '夏季週日電價',
  NN: '非夏季平日電價',
  NSA: '非夏季週六電價',
  NSU: '非夏季週日電價',
};

const colorList = [
  '#9b8bba',
  '#e098c7',
  '#8fd3e8',
  '#71669e',
  '#cc70af',
  '#7cb4cc',
];

const times: string[] = [];
for (let i = 0; i <= 24; i++) {
   for (let j = 0; j < 60; j += 30) {
      if (i === 24 && j > 0) {
         break;
      }
      times.push(`${i.toString().padStart(2, '0')}:${j.toString().padStart(2, '0')}`);
   }
}

export default function TouPageChartForDialog({ perDateData, day }: TouPageChartForDialogProps) {
  const [data, setData] = useState<Record<string, any>[]>([]);

   useEffect(() => {
      if (perDateData) {
         setData(
         perDateData.map((item, index) => ({
            value: [
               convertTime(item.start),
               convertTime(item.end),
               item.price,
               item.name,
            ],
            itemStyle: {
               color: colorList[index],
            },
         }))
         );
      }
   }, [perDateData]);

   const option = useMemo(() => {
      return {
         tooltip: {},
         xAxis: {
            type: 'category',
            data: times,
            name: '時間 (小時)',
            nameLocation: 'middle',
            boundaryGap: false,
            nameGap: 30,
            axisLabel: {
               interval: 3,
         },
         max: times.length - 1
         },
         yAxis: {
            type: 'value',
            name: '電價 (元/度)',
            splitLine: {
               show: false
            },
            axisLine: {
               show: true
            }
         },
         series: [
         {
            type: 'custom',
            renderItem: function(params:any, api:any) {
               var x0 = api.coord([api.value(0), 0])[0];
               var x1 = api.coord([api.value(1), 0])[0];
               var y0 = api.coord([api.value(0), 0])[1];
               var y1 = api.coord([api.value(0), api.value(2)])[1];
               var style = api.style();
               return {
                     type: 'rect',
                     shape: {
                        x: x0,
                        y: y0,
                        width: x1 - x0,
                        height: y1 - y0
                     },
                     style: style
               };
            },
            label: {
               show: true,
               position: 'top',
            },
            dimensions: ['起始時間', '結束時間', '電價'],
            encode: {
               x: [0, 1],
               y: 2,
               tooltip: [0, 1, 2],
               itemName: 3,
            },
            data: data,
         },
         ],
      }
   },[data])

   return (
      <div>
         <Box display={'flex'} >
         {day[0] === 'S' ?
            <WbSunnyOutlinedIcon color="warning" />
            :
            <AcUnitOutlinedIcon color="primary" />
         }
         <Typography ml={1} >
            {day ? chartTitle[day]: ''}
         </Typography>
         </Box>
         <ReactECharts option={option} style={{ width: '100%', height: '35vh', marginBottom: -7 }} />
      </div>
   );
}
