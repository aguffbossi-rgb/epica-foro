export default function PostItem({
  post,
  likes,
  onLike,
  comments,
  onLoadComments,
  newComment,
  onChangeComment,
  onAddComment,
  onDeleteComment,
  user
}) {
  return (
    <li>
      <b>{post.title}</b> — {post.content}
      <br />
      ❤️ {likes || 0}
      <br />

      <button onClick={() => onLike(post.id)}>
        ❤️ Like
      </button>

      <br /><br />

      <button onClick={() => onLoadComments(post.id)}>
        Ver comentarios
      </button>

      <ul>
        {(comments || []).map(c => (
          <li key={c.id}>
            💬 <b>{c.user}</b>: {c.content}

            {(user.role === "admin" ||
              user.username.toLowerCase() === c.user.toLowerCase()) && (
              <button onClick={() => onDeleteComment(post.id, c.id)}>
                🗑️
              </button>
            )}
          </li>
        ))}
      </ul>

      <input
        placeholder="Nuevo comentario"
        value={newComment || ""}
        onChange={e => onChangeComment(post.id, e.target.value)}
      />

      <button onClick={() => onAddComment(post.id)}>
        Comentar
      </button>
    </li>
  )
}
