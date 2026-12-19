import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useCall } from '../../contexts/CallContext';
import { Room, RoomStatus } from '../../types';
import { useRoomStatus } from '../../hooks/useRoomStatus';
import BrandLoader from '../UI/BrandLoader';
import ListPagination, { useListPagination } from '../UI/ListPagination';
import { apiFetch as fetch } from '../../services/apiFetch';
import { isDevPreview } from '../../config/devPreview';
import {
  Calendar,
  Clock,
  User as UserIcon,
  Users,
  Video,
  Play,
  CheckCircle,
  XCircle,
  AlertCircle,
  MessageSquare,
  Timer
} from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL;

interface Message {
  id: number;
  content: string;
  timestamp: string;
  read: boolean;
  banned: boolean;
  room_participant_id: number;
  sender_name: string;
}

interface Participant {
  id: number;
  user_id: number;
  room_id: number;
  user: {
    id: number;
    name: string;
  } | null;
}

interface RoomFrontend extends Omit<Room, 'start_time' | 'end_time' | 'participants' | 'teacher'> {
  start_time: Date;
  end_time: Date;
  teacher: {
    id: number;
    name: string;
  } | null;
  participants: Participant[];
  messages?: Message[];
  teacher_id: number; // Asegúrate de que este campo exista en tu tipo `Room` o agrégalo.
}


const RoomList: React.FC = () => {
  const { currentUser } = useAuth();
  const { startCall } = useCall();
  const [rooms, setRooms] = useState<RoomFrontend[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'past'>('upcoming');

  const [isMessageModalOpen, setIsMessageModalOpen] = useState(false);
  const [currentRoomMessages, setCurrentRoomMessages] = useState<Message[]>([]);
  const [currentRoomName, setCurrentRoomName] = useState('');
  const [currentTime, setCurrentTime] = useState(new Date());

  // Use room status hook for automatic activation
  const token = isDevPreview ? currentUser?.token ?? null : localStorage.getItem('token');
  const { statusData } = useRoomStatus(token);

  // Update current time every 30 seconds to refresh room status automatically
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 30000);

    return () => clearInterval(timer);
  }, []);

  const fetchRooms = useCallback(async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      console.log('Fetching rooms for current user role:', currentUser.role?.description);
      const response = await fetch(`${API_URL}/auth/rooms`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
      });

      if (!response.ok) throw new Error('Error al obtener las salas');

      const data = await response.json();

      const mappedRooms: RoomFrontend[] = data.map((room: any) => ({
        ...room,
        start_time: new Date(room.start_time),
        end_time: new Date(room.end_time),
        teacher_id: room.teacher_id, // Asumiendo que teacher_id es el creador.
      }));
      console.log('Mapped Rooms:', mappedRooms);
      setRooms(mappedRooms);
    } catch (error) {
      console.error('Error fetching rooms:', error);
    } finally {
      setLoading(false);
    }
  }, [currentUser, API_URL]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  const toggleRoomActive = async (roomId: number, currentStatus: boolean) => {
    if (!currentUser || (currentUser.role?.description !== 'Admin' && currentUser.role?.description !== 'Teacher')) {
      console.warn('No tienes permisos para cambiar el estado de la sala.');
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      console.error('Token de autenticación no encontrado.');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/auth/rooms/${roomId}/toggle`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          is_active: !currentStatus,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Error al actualizar la sala');
      }

      console.log(`Sala ${roomId} actualizada con éxito.`);
      fetchRooms();
    } catch (error) {
      console.error('Error actualizando la sala:', error);
    }
  };

  const formatDate = (date: Date) =>
    date.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });

  const formatTime = (date: Date) =>
    date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

  // Helper function to format countdown timer
  const formatTimeRemaining = (seconds: number): string => {
    if (seconds <= 0) return '';

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    if (hours > 0) {
      return `Disponible en ${hours}h ${minutes}m`;
    }
    return `Disponible en ${minutes}m`;
  };

  const getRoomStatus = (room: RoomFrontend, backendStatus?: RoomStatus) => {
    // Use backend status if available
    if (backendStatus) {
      switch (backendStatus.status) {
        case 'active':
          return { label: 'En curso', color: 'green', icon: Play };
        case 'scheduled':
          return { label: 'Programada', color: 'blue', icon: Calendar };
        case 'finished':
          return { label: 'Finalizada', color: 'gray', icon: CheckCircle };
      }
    }

    // Fallback to client-side calculation
    const now = currentTime;
    if (room.end_time < now) return { label: 'Finalizada', color: 'gray', icon: CheckCircle };
    if (room.start_time > now && room.is_active) return { label: 'Programada', color: 'blue', icon: Calendar };
    if (room.start_time > now && !room.is_active) return { label: 'Inactiva', color: 'red', icon: XCircle };
    if (room.start_time <= now && room.end_time >= now && room.is_active) return { label: 'En curso', color: 'green', icon: Play };
    if (room.start_time <= now && room.end_time >= now && !room.is_active) return { label: 'Inactiva (ahora)', color: 'red', icon: XCircle };
    return { label: 'Estado Desconocido', color: 'yellow', icon: AlertCircle };
  };

  const filteredRooms = rooms.filter((room) => {
    const now = currentTime;
    if (filter === 'upcoming') {
      return room.end_time >= now;
    }
    if (filter === 'past') {
      return room.end_time < now;
    }
    return true;
  });

  const pag = useListPagination(filteredRooms, filter);

  const openMessageModal = (room: RoomFrontend) => {
    setCurrentRoomMessages(room.messages || []);
    setCurrentRoomName(room.name);
    setIsMessageModalOpen(true);
  };

  const closeMessageModal = () => {
    setIsMessageModalOpen(false);
    setCurrentRoomMessages([]);
    setCurrentRoomName('');
  };


  if (loading) {
    return (
      <div className="ui-surface flex justify-center items-center p-8 bg-white rounded-2xl">
        <BrandLoader label="Cargando salas..." />
      </div>
    );
  }

  return (
    <div className="ui-page-enter">
      <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-gray-900">Salas de Videollamada</h1>
          <p className="mt-1 text-sm text-gray-500">Encuentra tu próxima clase o consulta las anteriores.</p>
        </div>
        <div className="flex flex-wrap justify-center sm:justify-start gap-1.5 w-full sm:w-auto rounded-xl border border-gray-200/80 bg-white/80 p-1.5">
          <button
            onClick={() => setFilter('upcoming')}
            aria-pressed={filter === 'upcoming'}
            className={`ui-tab ui-interactive px-3 py-1.5 rounded-lg text-sm font-medium ${filter === 'upcoming'
              ? 'bg-orange-500 text-white shadow-sm'
              : 'bg-gray-100 text-gray-700 hover:bg-orange-50'
              }`}
          >
            Próximas
          </button>
          <button
            onClick={() => setFilter('past')}
            aria-pressed={filter === 'past'}
            className={`ui-tab ui-interactive px-3 py-1.5 rounded-lg text-sm font-medium ${filter === 'past'
              ? 'bg-orange-500 text-white shadow-sm'
              : 'bg-gray-100 text-gray-700 hover:bg-orange-50'
              }`}
          >
            Pasadas
          </button>
          <button
            onClick={() => setFilter('all')}
            aria-pressed={filter === 'all'}
            className={`ui-tab ui-interactive px-3 py-1.5 rounded-lg text-sm font-medium ${filter === 'all'
              ? 'bg-orange-500 text-white shadow-sm'
              : 'bg-gray-100 text-gray-700 hover:bg-orange-50'
              }`}
          >
            Todas
          </button>
        </div>
      </div>

      {filteredRooms.length === 0 ? (
        <div className="ui-empty-state ui-surface ui-feedback bg-white rounded-2xl p-8 sm:p-10 text-center mx-auto max-w-lg">
          <span className="ui-icon-tile inline-flex items-center justify-center p-4 rounded-2xl bg-orange-50 text-orange-500 mb-4" aria-hidden="true">
            <Calendar className="w-8 h-8" />
          </span>
          <h2 className="text-lg sm:text-xl font-medium text-gray-700 mb-1 sm:mb-2">No hay salas disponibles</h2>
          <p className="text-sm text-gray-500">
            {filter === 'upcoming'
              ? 'No hay salas programadas próximamente.'
              : filter === 'past'
                ? 'No hay salas pasadas.'
                : 'No hay salas creadas.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {pag.items.map((room) => {
            // Get backend status for this room
            const backendStatus = statusData?.rooms.find(r => r.id === room.id);
            const status = getRoomStatus(room, backendStatus);
            const StatusIcon = status.icon;
            const now = currentTime;

            // Use backend can_activate if available, otherwise fallback to client-side logic
            const isInScheduledTime = room.start_time <= now && room.end_time >= now;
            const isLiveSimplified = isInScheduledTime;

            const uniqueParticipants = new Set(room.participants.map(p => p.user_id)).size;

            // *** USE BACKEND can_activate FIELD AS SOURCE OF TRUTH ***
            let canJoinRoom = false;
            if (backendStatus) {
              // Backend determines if user can activate/join the room
              canJoinRoom = backendStatus.can_activate;
            } else {
              // Fallback to client-side logic if backend status not available
              if (currentUser?.role?.description === 'Admin') {
                canJoinRoom = isLiveSimplified && (room.teacher_id === currentUser.id || room.participants.some(p => p.user_id === currentUser.id));
              } else if (currentUser?.role?.description === 'Teacher') {
                canJoinRoom = isLiveSimplified && room.teacher_id === currentUser.id;
              } else if (currentUser?.role?.description === 'Student') {
                canJoinRoom = isLiveSimplified && room.participants.some(p => p.user_id === currentUser.id);
              }
            }


            return (
              <div key={room.id} className="ui-card ui-stagger-item group bg-white rounded-2xl border border-gray-200 border-t-[3px] border-t-orange-200 overflow-hidden flex flex-col">
                <div className="p-4 sm:p-5 flex-grow">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-3">
                    <h2 className="text-base sm:text-lg font-semibold tracking-tight text-gray-900 flex-1 min-w-0 break-words mb-2 sm:mb-0 sm:pr-2">{room.name}</h2>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-${status.color}-100 text-${status.color}-800`}
                      >
                        <StatusIcon className={`w-3 h-3 mr-1 text-${status.color}-500`} />
                        {status.label}
                      </span>
                      {(backendStatus?.status === 'active' || (backendStatus?.status === 'scheduled' && backendStatus.time_until_start <= 0)) && (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          <span className="ui-status-dot" aria-hidden="true" />
                          En vivo
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-gray-600 text-sm leading-relaxed break-words mb-3 sm:mb-4">{room.description}</p>

                  <div className="space-y-2 mb-3 sm:mb-4 rounded-xl border border-gray-100 bg-gray-50/70 p-3 text-xs sm:text-sm">
                    <div className="flex items-center text-gray-500">
                      <Calendar className="w-4 h-4 mr-2" />
                      {formatDate(room.start_time)}
                    </div>
                    <div className="flex items-center text-gray-500">
                      <Clock className="w-4 h-4 mr-2" />
                      {formatTime(room.start_time)} - {formatTime(room.end_time)}
                    </div>
                    {room.teacher && (
                      <div className="flex items-center text-sm text-gray-500">
                        <UserIcon className="w-4 h-4 mr-2" />
                        <span className="font-semibold">Profesor:&nbsp;</span> {room.teacher.name}
                      </div>
                    )}
                    <div className="flex items-center text-sm text-gray-500">
                      <Users className="w-4 h-4 mr-2" />
                      <span className="font-semibold">Participantes:&nbsp;</span> {uniqueParticipants}
                    </div>
                  </div>

                  {/* PRIMERA FILA DE BOTONES: Unirse/Ver Sala y Activar/Desactivar */}
                  <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 mb-2">
                    {/* Check if room should be active: either backend says 'active' OR time_until_start <= 0 */}
                    {(backendStatus?.status === 'active' || (backendStatus?.status === 'scheduled' && backendStatus.time_until_start <= 0)) ? (
                      canJoinRoom ? (
                        <button
                          onClick={() => startCall(String(room.id))}
                          disabled={isDevPreview}
                          title={isDevPreview ? 'Las videollamadas están deshabilitadas en esta vista previa local.' : undefined}
                          className="ui-interactive bg-green-500 hover:bg-green-600 text-white px-3 py-2 rounded-xl shadow-sm flex items-center justify-center text-sm w-full flex-grow"
                        >
                          <Video className="w-4 h-4 mr-2" />
                          Unirse
                        </button>
                      ) : (
                        <span className="text-sm text-gray-500 px-3 py-2 w-full text-center sm:text-left flex-grow">
                          No tienes permiso para unirte a esta sala.
                        </span>
                      )
                    ) : backendStatus?.status === 'scheduled' && backendStatus.time_until_start > 0 ? (
                      <div className="flex items-center text-sm text-blue-600 px-3 py-2 w-full flex-grow">
                        <Timer className="w-4 h-4 mr-2" />
                        {formatTimeRemaining(backendStatus.time_until_start)}
                      </div>
                    ) : (
                      <span className="text-sm text-gray-500 px-3 py-2 w-full text-center sm:text-left flex-grow">
                        {room.start_time > now ? 'Próximamente' : 'Finalizada'}
                      </span>
                    )}


                    {(currentUser?.role?.description === 'Admin' || (currentUser?.role?.description === 'Teacher' && room.teacher_id === currentUser.id)) && (
                      <button
                        onClick={() => toggleRoomActive(room.id, room.is_active)}
                        className={`ui-interactive px-3 py-2 rounded-xl text-sm w-full flex-grow ${room.is_active
                          ? 'bg-red-100 text-red-700 hover:bg-red-200'
                          : 'bg-green-100 text-green-700 hover:bg-green-200'
                          }`}
                        disabled={room.end_time < now}
                      >
                        {room.is_active ? 'Desactivar' : 'Activar'}
                      </button>
                    )}
                  </div>
                </div>

                {/* SEGUNDA FILA (INFERIOR): Botón de Ver Mensajes (solo para administradores) */}
                {(currentUser?.role?.description === 'Admin') && (
                  <div className="p-4 sm:p-5 border-t border-gray-100 bg-gray-50/60">
                    {room.messages && room.messages.length > 0 ? (
                      <button
                        onClick={() => openMessageModal(room)}
                        className="ui-interactive bg-purple-100 text-purple-700 hover:bg-purple-200 px-3 py-2 rounded-xl flex items-center justify-center text-sm w-full"
                      >
                        <MessageSquare className="w-4 h-4 mr-2" />
                        Ver Mensajes ({room.messages.length})
                      </button>
                    ) : (
                      <span className="text-sm text-gray-400 text-center block">
                        No hay mensajes para esta sala.
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ListPagination controls={pag.controls} label="salas" />

      {/* Modal para mostrar mensajes (sin cambios) */}
      {isMessageModalOpen && (
        <div className="ui-feedback fixed inset-0 bg-gray-950/50 backdrop-blur-sm flex justify-center items-center p-4 z-50">
          <div className="ui-modal-panel bg-white rounded-2xl shadow-2xl border border-gray-100 w-full max-w-md md:max-w-lg lg:max-w-xl max-h-[80vh] overflow-hidden flex flex-col">
            <div className="flex justify-between items-center p-4 border-b">
              <h2 className="text-lg font-semibold text-gray-800">Mensajes de "{currentRoomName}"</h2>
              <button onClick={closeMessageModal} className="ui-interactive text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg">
                <XCircle className="w-6 h-6" />
              </button>
            </div>
            <div className="p-4 flex-grow overflow-y-auto custom-scrollbar">
              {currentRoomMessages.length === 0 ? (
                <p className="text-gray-600 text-center">No hay mensajes para esta sala.</p>
              ) : (
                <div className="space-y-3">
                  {currentRoomMessages.map((msg) => (
                    <div key={msg.id} className={`p-3 rounded-xl ${msg.banned ? 'bg-red-100' : 'bg-gray-50 border border-gray-100'}`}>
                      <p className="text-xs text-gray-500 mb-1">
                        <span className="font-semibold">{msg.sender_name}</span> el {new Date(msg.timestamp).toLocaleString('es-ES')}
                      </p>
                      <p className={`text-gray-800 ${msg.banned ? 'line-through text-red-700 italic' : ''}`}>
                        {msg.content}
                      </p>
                      {msg.banned && <p className="text-red-500 text-xs mt-1">Mensaje censurado</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="p-4 border-t">
              <button
                onClick={closeMessageModal}
                className="ui-interactive w-full bg-orange-500 hover:bg-orange-600 text-white py-2 rounded-xl text-sm shadow-sm"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RoomList;
