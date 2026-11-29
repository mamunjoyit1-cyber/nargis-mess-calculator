// Firebase web config. These values are NOT secrets: they only say which project to talk to.
// Safety comes from the Firestore rules (see firestore.rules), not from hiding these.
export const firebaseConfig = {
  apiKey: 'AIzaSyAP65roafXGd_kgucO7mb49CTp5pT7yFwU',
  authDomain: 'nargis-mess.firebaseapp.com',
  projectId: 'nargis-mess',
  storageBucket: 'nargis-mess.firebasestorage.app',
  messagingSenderId: '819374698653',
  appId: '1:819374698653:web:7321839c662a92c14b6474',
}

// Users log in with a plain username. Firebase needs an e-mail, so we add a fake domain.
export const USER_DOMAIN = 'nargis-mess.app'
export const ADMIN_USERNAME = 'admin'
export const STAFF_USERNAMES = ['admin', 'manager', 'manager1']
