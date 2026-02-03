import { useEffect, useState } from "react"
import {
  login,
  getMe,
  saveToken,
  logout,
  getMyPosts,
  getAllPosts,
  createPost,
  deletePost,
  likePost,
  getLikes,
  getComments,
  addComment,
  deleteComment
} from "./api"

import PostItem from "./components/PostItem"

function App() {
  const [user, setUser] = useState(null)
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [posts, setPosts] = useState([])
  const [feed, setFeed] = useState([])
  const [likes, setLikes] = useState({})
  const [comments, setComments] = useState({})
  const [newComment, setNewComment] = useState({})
  const [title, setTitle] = useState("")
  const [content, setContent] = useState("")

  // ---------- AUTH ----------

  async function handleLogin(e) {
    e.preventDefault()
    const data = await login(username, password)
    if (!data) return
    saveToken(data.access_token)
    const me = await getMe()
    setUser(me)
  }

  function handleLogout() {
    logout()
    setUser(null)
    setPosts([])
    setComments({})
    setLikes({})
  }

  // ---------- POSTS ----------

  async function loadPosts() {
    const posts2 = await getMyPosts()
    if (!Array.isArray(posts2)) return

    setPosts(posts2)

    const likeData = {}
    for (let p of posts2) {
      const res = await getLikes(p.id)
      likeData[p.id] = res.likes
    }
    setLikes(likeData)
  }

  async function handleCreate(e) {
    e.preventDefault()
    await createPost(title, content)
    setTitle("")
    setContent("")
    loadPosts()
    loadFeed()
  }

  async function handleLike(postId) {
    await likePost(postId)
    loadPosts()
  }

  async function loadFeed() {
    const data = await getAllPosts()
    if (Array.isArray(data)) setFeed(data)
  }

  // ---------- COMMENTS ----------

  async function loadComments(postId) {
    const data = await getComments(postId)
    if (!Array.isArray(data)) return
    setComments(prev => ({ ...prev, [postId]: data }))
  }

  async function handleAddComment(postId) {
    const text = newComment[postId]
    if (!text || text.trim() === "") return
    await addComment(postId, text)
    setNewComment(prev => ({ ...prev, [postId]: "" }))
    loadComments(postId)
  }

  async function handleDeleteComment(postId, commentId) {
    await deleteComment(commentId)
    loadComments(postId)
  }

  // ---------- EFFECTS ----------

  useEffect(() => {
    if (!localStorage.getItem("token")) return
    getMe().then(u => u && setUser(u))
  }, [])

  useEffect(() => {
    if (user) {
      loadPosts()
      loadFeed()
    }
  }, [user])

  // ---------- UI ----------

  return (
    <div style={{ padding: 30, maxWidth: 800, margin: "0 auto" }}>
      <h1>Epic</h1>

      {!user ? (
        <form onSubmit={handleLogin}>
          <input
            placeholder="Usuario"
            value={username}
            onChange={e => setUsername(e.target.value)}
          />
          <br />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={e => setPassword(e.target.value)}
          />
          <br />
          <button>Login</button>
        </form>
      ) : (
        <>
          <p>👤 {user.username} ({user.role})</p>
          <button onClick={handleLogout}>Logout</button>

          <h2>Nuevo post</h2>
          <form onSubmit={handleCreate}>
            <input
              placeholder="Título"
              value={title}
              onChange={e => setTitle(e.target.value)}
            />
            <br />
            <textarea
              placeholder="Contenido"
              value={content}
              onChange={e => setContent(e.target.value)}
            />
            <br />
            <button>Publicar</button>
          </form>

          <h2>Feed público</h2>
          {feed.map(p => (
            <div
              key={p.id}
              style={{
                border: "1px solid #ccc",
                padding: 12,
                marginBottom: 12,
                borderRadius: 8,
                background: "#fafafa"
              }}
            >
              <h3>{p.title}</h3>
              <p>{p.content}</p>
              <small>Post #{p.id}</small>
            </div>
          ))}

          <h2>Mis posts</h2>
          <ul>
            {posts.map(p => (
              <PostItem
                key={p.id}
                post={p}
                likes={likes[p.id]}
                comments={comments[p.id]}
                newComment={newComment[p.id]}
                user={user}
                onLike={handleLike}
                onDeletePost={(id) => deletePost(id).then(loadPosts)}
                onLoadComments={loadComments}
                onAddComment={handleAddComment}
                onChangeComment={(id, value) =>
                  setNewComment(prev => ({ ...prev, [id]: value }))
                }
                onDeleteComment={handleDeleteComment}
              />
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

export default App
