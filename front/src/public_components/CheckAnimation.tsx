import React from 'react';
import { Box, CircularProgress } from '@mui/material';
import { keyframes } from '@emotion/react';
import CheckIcon from '@mui/icons-material/Check';

const checkAnimation = keyframes`
   0% {
      opacity: 0;
      transform: scale(0);
   }
   100% {
      opacity: 1;
      transform: scale(1);
   }
`;

const circleSize = 120;

function CheckAnimation() {
   const [completed, setCompleted] = React.useState(false);
   const [progress, setProgress] = React.useState<number>(0);

   React.useEffect(() => {
      const timer1 = setInterval(() => {
         setProgress((prevProgress) => (prevProgress >= 100 ? prevProgress : prevProgress + 5));
       }, 1);

      const timer2 = setTimeout(() => setCompleted(true), 400);

      return () => {
         clearTimeout(timer2);
         clearInterval(timer1)
      }
   }, []);

  return (
    <Box position="relative" display="inline-block" mr={2}>
      <CircularProgress
        variant="determinate"
        value={progress}
        size={circleSize}
        color='success'
        thickness={2}
      />
      {completed && (
        <CheckIcon
            sx={{
               fontSize: 110,
               position: 'absolute',
               top: '5%',
               left: '3%',
               transform: 'translate(-50%, -50%)',
               color: 'success.main',
               animation: `${checkAnimation} 0.5s forwards`
            }}
        />
      )}
    </Box>
  );
}

export default CheckAnimation;
