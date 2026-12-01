import { collection, doc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { store } from './state'
export const renovationRef = () => doc(db, 'renovations', store.selectedRenovationId)
export const categoryRef = id => doc(db, 'categories', id)
export const usersCollection = () => collection(db, 'users')
