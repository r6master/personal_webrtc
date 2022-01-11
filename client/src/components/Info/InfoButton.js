import React from 'react';

function InfoButton(props) {
    return (
        <button
            id={props.buttonId}
            onClick={props.onClick}
        >
            {props.text}
        </button>
    );
}

export default InfoButton;