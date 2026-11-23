import { useTheme } from "@mui/material";

interface SvgBoxGridProps {
   gridWidth: number;
}

const SvgBoxGrid = ({ gridWidth }: SvgBoxGridProps) => {
   const theme = useTheme();
   const smallPath = `M ${gridWidth} 0 L 0 0 0 ${gridWidth}`;
   const bigPatternWidth = `${gridWidth * 4}`;
   const bigPath = `M ${bigPatternWidth} 0 L 0 0 0 ${bigPatternWidth}`;

   return (
      <g>
         <defs>
            <pattern id="smallGrid" width={`${gridWidth}`} height={`${gridWidth}`} patternUnits="userSpaceOnUse">
               <path
                  d={smallPath}
                  className='samll-grid-box'
                  fill='none'
                  stroke={theme.palette.mode === 'dark' ? 'rgba(100,100,100,0.3)' : 'rgba(180,180,180,0.5)'}
                  strokeWidth="0.5"
               />
            </pattern>
            <pattern id="grid" width={bigPatternWidth} height={bigPatternWidth} patternUnits="userSpaceOnUse">
               <rect width={bigPatternWidth} height={bigPatternWidth} fill="url(#smallGrid)"/>
               <path d={bigPath} fill="none" stroke={theme.palette.mode === 'dark' ? 'rgba(100,100,100,0.2)' : 'rgba(180,180,180,0.5)'} strokeWidth="1"/>
            </pattern>
         </defs>
         <rect width="100%" height="100%" fill="url(#grid)" />
      </g>
   );
};

export default SvgBoxGrid;
