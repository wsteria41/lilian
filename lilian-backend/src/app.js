require('dotenv').config()

const express = require('express')
const cors = require('cors')
const pool = require('./config/db')
const authRoutes = require('./routes/authRoutes')
const productRoutes = require('./routes/productRoutes')
const orderRoutes = require('./routes/orderRoutes')


const app = express()
const helmet = require('helmet')
const rateLimit = require('express-rate-limit')

app.use(cors({
  origin: (process.env.FRONTEND_URL || 'http://localhost:3001').split(','),
}))
app.use(express.json())

app.set('trust proxy', 1)
app.use(helmet())

app.use('/api/auth', authLimiter, authRoutes)
app.use('/api/products', productRoutes)
app.use('/api/orders', orderRoutes)

app.get('/', (req, res) => {
    res.json({message: 'Lilian backend API running.'})
})

const PORT = process.env.PORT || 3000

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Хэт олон оролдлого хийлээ. 15 минутын дараа дахин оролдоно уу.' },
})

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`)
})

//test db
pool.query('SELECT NOW()', (err, res)=> {
    if(err){
        console.log('Connection lost',err)
    }else{
        console.log('Connected to db', res.rows[0])
    }
})

module.exports = app