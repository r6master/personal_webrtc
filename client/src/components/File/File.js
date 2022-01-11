import { Button } from '@mui/material';
import React, { useState } from 'react';
import { displayStatus } from '../../utils/util';
import styles from "./File.module.css";
function File({dataChannels}) {
    let files;
    // const [files, setFiles] = useState([])
    const [fileName, setFileName] = useState("선택된 파일 없음");

    const handleFile = (event) => {
        const fileList = event.target.files;
        
   
          //init files
        files = [];
      
        // if(loadSelectedFiles(fileList)) {
        //   // activate send file button
        // }
        loadSelectedFiles(fileList)
        // console.log(loadSelectedFiles(fileList).then((res)=> { res}))
      }


      async function loadSelectedFiles(fileList) {
        let totalFiles = fileList.count;
        let successCount = 0;
      
        for (const file of fileList) {
          // Not supported in Safari for iOS.
          const name = file.name ? file.name : 'NOT SUPPORTED';
          // Not supported in Firefox for Android or Opera for Android.
          const type = file.type ? file.type : 'NOT SUPPORTED';
          // Unknown cross-browser support.
          const size = file.size ? file.size : 'NOT SUPPORTED';
          // displayStatus({file, name, type, size});
      
          displayStatus(`reading file : ${name} ${type} ${size}`);
      
          //read file
          try {
            let loadedFile = await readFile(file);
            files.push(loadedFile);
            // setFiles([loadedFile])
            // console.log(files,'loaded')
            successCount++;
          } catch (error) {
            displayStatus('(ERROR)' + error.message);
          }
        }
      
        displayStatus(`${successCount} files are loaded out of ${totalFiles}`);
      
        if (totalFiles == successCount) {
          return true;
        } else {
          return false;
        }
      }

      function readFile(file) {
        const reader = new FileReader();
      
        return new Promise((resolve, reject)=>{
          reader.onerror = () => {
            reader.abort();
            reject('file load error');
          };
      
          reader.onload = () => {
            resolve(reader.result);
          };
      
          reader.onprogress = (event) => {
            if (event.loaded && event.total) {
              const percent = (event.loaded / event.total) * 100;
              // displayStatus(`Progress: ${Math.round(percent)}`);
              displayStatus(`Progress: ${Math.round(percent)}`);
            }
          }
      
          reader.readAsDataURL(file);
        });
      }
      
    //   function readFile(file) {
    //     const reader = new FileReader();
      
    //     reader.addEventListener('progress', (event) => {
    //       if (event.loaded && event.total) {
    //         const percent = (event.loaded / event.total) * 100;
    //         // displayStatus(`Progress: ${Math.round(percent)}`);
    //         displayStatus(`Progress: ${Math.round(percent)}`);
    //       }
      
    //       reader.addEventListener('load', (event) => {
    //         displayStatus(`file load completed`);
      
    //         files.push(reader.result)
    //       });
      
    //       reader.addEventListener('error', (event) => {
    //         displayStatus(`file load error`);
    //       });
    //     });
    //     reader.readAsDataURL(file);
    //   }


    function sendFile(file) {
        console.log(file,'dd')
            // file = file[0]
        // Split data channel message in chunks of this byte length.
        let CHUNK_LEN = 64000;
        let len = file.data.byteLength,
          n = len / CHUNK_LEN | 0;
        let channelIDs = Object.keys(dataChannels.current);
      
        displayStatus('Sending a total of ' + len + ' byte(s)');
        for (let i=0; i<channelIDs.length; i++) {
          let id = channelIDs[i];
      
          dataChannels.current[id].send(len);
        
          // split the photo and send in chunks of about 64KB
          for (let i = 0; i < n; i++) {
            let start = i * CHUNK_LEN,
              end = (i + 1) * CHUNK_LEN;
            displayStatus(start + ' - ' + (end - 1));
            dataChannels.current[id].send(file.data.subarray(start, end));
          }
        
          // send the reminder, if any
          if (len % CHUNK_LEN) {
            displayStatus('last ' + len % CHUNK_LEN + ' byte(s)');
            dataChannels.current[id].send(file.data.subarray(n * CHUNK_LEN));
          }
      
          displayStatus(`file sent to user : ${id}`);
        }
      }

    return (
        // <section className={`${styles.Etc} file`}>÷
        <section className={`${styles.Etc} ${styles.file}`}>
          <label htmlFor="fileSelector" className={styles.FileLabel}>
            <input
              style={{ display: "none" }}
              type="file"
              accept=".jpg, .jpeg, .png, .pdf, .mov, .avi"
              id="fileSelector"
              name="file-input"
              onChange={(e) => {
                // console.log(e.target.files);
                setFileName(e.target.files[0].name);
                handleFile(e)
              }}
            />
            <Button variant="outlined" component="span" id="snedFile">
              Choose File
            </Button>
            <div>{fileName}</div>
          </label>
          <Button variant="outlined" onClick={()=>sendFile(files)}>Send File</Button>
        </section>
    );
}

export default File;



