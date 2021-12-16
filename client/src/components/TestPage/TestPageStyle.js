import { CardContent, Grid, styled } from "@mui/material";
import { border, borderRadius, margin, padding } from "@mui/system";
// import { height } from "@mui/system";

export const CardContentNoPadding = styled(CardContent)(`
  padding: 5px 2px 0px 2px;
  height: 13%;
  
  border: 1px solid black;
  &:last-child {
    padding-bottom: 0px;
  };
`);

// export const VideoGrid = styled(grid)(``)

export const videoGrid = {
width:"40%",
height:"50%",
// marginRight:"2rem"
}

export const videoCard = {
  width:"100%", 
  // maxWidth:"350px", 
  height:"95%"
}
export const video = {
  backgroundColor:"rgba(0,0,0,.8)", 
  height:'87%'
}

export const spaceButton = {
    // width:'10rem', 
    height:'2.5rem'
}

export const spaceInput = {
    // padding:".5rem 1rem", 
    borderBottom:'2px solid black',
    overflow:"hidden",
    height:'10%'
}

export const userInfoStack = {
  height:"77.2%" ,
  overflowY:'scroll'
}

export const chatBody = {
  height:'90%',
  width:'92%',
  overflowY:'scroll',
  paddingLeft: "1.5rem",
  // paddingTop: "1rem",
  border:'1px solid #2C2C31',
  borderRadius:'10px',
  margin:'.5rem',
  marginBottom:'0px',
  backgroundColor:'#ABC0D0'
  
}

export const message = {
  height:'10%'
}