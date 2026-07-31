const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Serve the frontend files (HTML/CSS/JS) from the "public" folder
app.use(express.static(path.join(__dirname, 'public')));

// Keep track of online users per room (in memory for now — no database yet)
const roomUsers = {}; // { roomName: [ { id, username }, ... ] }

io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  // When a user joins a room
  socket.on('joinRoom', ({ username, room }) => {
    socket.join(room);
    socket.username = username;
    socket.room = room;

    if (!roomUsers[room]) roomUsers[room] = [];
    roomUsers[room].push({ id: socket.id, username });

    // Tell everyone in the room who is online now
    io.to(room).emit('roomUsers', roomUsers[room]);

    // Notify others that someone joined
    socket.to(room).emit('message', {
      username: 'System',
      text: `${username} joined the room`,
      time: new Date().toLocaleTimeString(),
    });
  });

  // When a user sends a message
  socket.on('chatMessage', (text) => {
    io.to(socket.room).emit('message', {
      username: socket.username,
      text,
      time: new Date().toLocaleTimeString(),
    });
  });

  // When a user disconnects
  socket.on('disconnect', () => {
    const room = socket.room;
    if (room && roomUsers[room]) {
      roomUsers[room] = roomUsers[room].filter((u) => u.id !== socket.id);
      io.to(room).emit('roomUsers', roomUsers[room]);
      socket.to(room).emit('message', {
        username: 'System',
        text: `${socket.username} left the room`,
        time: new Date().toLocaleTimeString(),
      });
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
