import React from 'react';
import { Card, CardMedia, Typography } from '@mui/material';
import { CardContentNoPadding, video, videoCard } from './TestPageStyle';





function VideoCard({userName}) {
    return (
        <Card style={videoCard}>
        <CardMedia
// style={{height: 0, paddingTop: '56.25%'}}
            component='video'
            alt='video'
            style={video}
        />
        <CardContentNoPadding>
            <Typography variant='h6'>
                {userName}
            </Typography>
        </CardContentNoPadding>
    </Card>
    );
}

export default VideoCard;