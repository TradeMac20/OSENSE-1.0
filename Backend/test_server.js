const express = require('express');
const cors = require('cors');

const app = express();

app.use(cors());
app.use(express.json());

const PORT = 4000;

const data = 4;

app.get('/',(req,res)=> {
    res.send('Server is active')
});

app.get('/data',(req,res)=> {
    res.send(`The number is ${data}`)
});

app.listen(PORT, ()=> console.log(`Server running on port ${PORT}`));

module.exports = app;