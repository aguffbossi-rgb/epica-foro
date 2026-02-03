const API_URL = "http://127.0.0.1:8000"

// ---------- TOKEN ----------
export function saveToken(token) {
  localStorage.setItem("token", token)
}

export function getToken() {
  return localStorage.getItem("token")
}

export function logout() {
  localStorage.removeItem("token")
}

// ---------- HELPER ----------
async function safeFetch(url, options = {}) {
  const res = await fetch(url, options)
  if (res.status === 401) {
    logout()
    return null
  }
  return res
}

// ---------- AUTH ----------
export async function login(username, password) {
  const form = new URLSearchParams()
  form.append("username", username)
  form.append("password", password)

  const res = await fetch(`${API_URL}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  })

  if (!res.ok) return null
  return res.json()
}

export async function getMe() {
  const token = getToken()
  const res = await safeFetch(`${API_URL}/me`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res) return null
  return res.json()
}

// ---------- POSTS ----------
export async function getMyPosts() {
  const token = getToken()
  const res = await safeFetch(`${API_URL}/my-posts`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res) return []
  return res.json()
}

export async function getAllPosts() {
  const res = await fetch(`${API_URL}/posts`)
  if (!res.ok) return []
  return res.json()
}

export async function createPost(title, content) {
  const token = getToken()
  const res = await safeFetch(`${API_URL}/posts`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ title, content }),
  })
  if (!res) return null
  return res.json()
}

export async function deletePost(postId) {
  const token = getToken()
  const res = await safeFetch(`${API_URL}/posts/${postId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  })
  return !!res
}

// ---------- LIKES ----------

export async function getLikes(postId) {
  const res = await fetch(`${API_URL}/posts/${postId}/likes`)
  if (!res.ok) return { likes: 0 }
  return res.json()
}

export async function likePost(postId) {
  const token = getToken()

  const res = await fetch(`${API_URL}/posts/${postId}/like`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!res.ok) return null
  return res.json()
}


// ---------- COMMENTS ----------
export async function getComments(postId) {
  const token = getToken()
  const res = await safeFetch(`${API_URL}/posts/${postId}/comments`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res) return []
  return res.json()
}

export async function addComment(postId, content) {
  const token = getToken()
  const res = await safeFetch(`${API_URL}/posts/${postId}/comments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ content }),
  })
  if (!res) return null
  return res.json()
}

export async function deleteComment(commentId) {
  const token = getToken()
  const res = await safeFetch(`${API_URL}/comments/${commentId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  })
  return !!res
}
