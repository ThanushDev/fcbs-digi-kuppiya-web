// One-time backfill: copy sanitized mentor data from `mentors` to `publicMentors`.
// Run with: node scripts/backfill-public-mentors.cjs
// Requires FIREBASE_SERVICE_ACCOUNT (JSON) and FIREBASE_STORAGE_BUCKET env vars.
const { initializeApp, cert } = require('firebase-admin/app')
const { getFirestore } = require('firebase-admin/firestore')

const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT
  ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
  : {
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY
        ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
        : undefined,
    }

initializeApp({
  credential: cert(serviceAccount),
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
})

const db = getFirestore()

function sanitizeMentor(m, orderIndex) {
  return {
    name: m.firstName && m.lastName ? `${m.title || ''} ${m.firstName} ${m.lastName}`.trim() : m.name || '',
    nickname: m.nickname || '',
    role: m.role || '',
    batch: m.batch || '',
    department: m.department || 'bms',
    photo: m.imageUrl || m.image || m.photoURL || m.photo || '',
    order: orderIndex,
  }
}

async function backfill() {
  const mentorsSnap = await db.collection('mentors').orderBy('createdAt').get()
  const batch = db.batch()
  let count = 0

  mentorsSnap.docs.forEach((doc, i) => {
    const data = doc.data()
    const publicData = sanitizeMentor(data, i)
    const publicRef = db.collection('publicMentors').doc(doc.id)
    batch.set(publicRef, publicData)
    count++
  })

  await batch.commit()
  console.log(`Backfilled ${count} mentors to publicMentors collection.`)
  process.exit(0)
}

backfill().catch((err) => {
  console.error('Backfill failed:', err)
  process.exit(1)
})
