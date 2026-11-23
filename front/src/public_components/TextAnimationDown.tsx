import { useState, useEffect } from 'react';
import Typography from '@mui/material/Typography';
import { Box } from '@mui/material';
import { keyframes } from '@emotion/react';

const fadeInFromTop = keyframes`
  0% {
    opacity: 0;
    transform: translateY(-30px);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
`;

interface TextAnimationUpProps {
   text: string;
   fontSize: string;
   color: string;
}

export default function TextAnimationDown ({ text, fontSize, color }: TextAnimationUpProps) {
   const [completed, setCompleted] = useState<boolean>(false);

   useEffect(() => {
      const timer = setTimeout(() => setCompleted(true), 1000);
      return () => clearTimeout(timer);
   }, []);

  return (
   <Box>
      {completed ?
         <Typography
            sx={{
               animation: `${fadeInFromTop} 1s forwards`,
               fontSize: fontSize,
               color: color
            }}
         >
            {text}
         </Typography>: <></>
      }
   </Box>
  );
}
