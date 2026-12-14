import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: 'AIzaSyAwDGr9PF1QTDSeZMIQm_6gj7kMgGJDffc',
  authDomain: 'hannun-ledger-d530a.firebaseapp.com',
  projectId: 'hannun-ledger-d530a',
  appId: '1:889231329823:web:a61dd484bc5451cbb4632a',
}

const app = initializeApp(firebaseConfig)

export const auth = getAuth(app)
export const db = getFirestore(app)