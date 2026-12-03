# My Old Grimoire


## How to Start the Project

### With npm

Use the npm install command to install the dependencies, then npm start to launch the project.

The project was tested on node 19.

## Back-end

The API is in the `backend` folder. It needs Node.js and a MongoDB database (for example MongoDB Atlas).

1. Go to the folder: `cd backend`
2. Install the dependencies: `npm install`
3. Copy `.env.example` to `.env` and fill in:
   - `PORT`: keep `4000`, the front-end calls this port
   - `MONGODB_URI`: your MongoDB connection string
   - `JWT_SECRET`: a long random string used to sign tokens
4. Start the server: `npm start` (or `npm run dev` to restart on changes)

Run the front-end from the project root in a second terminal.

Uploaded images are limited to 10 MB, resized to a maximum width of 800 px, converted to WebP and saved in `backend/images`.
