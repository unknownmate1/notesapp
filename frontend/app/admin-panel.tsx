import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import api from '../utils/api';

interface Helper {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  profile_image: string | null;
  helper_id: string;
  helper_profile: {
    category: string;
    skills: string[];
    hourly_rate: number;
    location: string;
    account_status: string;
  };
  average_rating: number | null;
  total_reviews: number;
}

export default function AdminPanel() {
  const router = useRouter();
  const [helpers, setHelpers] = useState<Helper[]>([]);
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadHelpers();
  }, [filter]);

  const loadHelpers = async () => {
    try {
      if (filter === 'pending') {
        const response = await api.get('/admin/pending-helpers');
        setHelpers(response.data);
      } else {
        const response = await api.get('/helpers?show_all=true');
        const filtered = response.data.filter((h: Helper) => {
          if (filter === 'all') return true;
          return h.helper_profile?.account_status === filter;
        });
        setHelpers(filtered);
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to load helpers');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleApprove = async (helperId: string) => {
    Alert.alert(
      'Approve Helper',
      'Are you sure you want to approve this helper?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve',
          onPress: async () => {
            try {
              await api.put(`/admin/approve-helper/${helperId}`);
              Alert.alert('Success', 'Helper approved!');
              loadHelpers();
            } catch (error) {
              Alert.alert('Error', 'Failed to approve helper');
            }
          },
        },
      ]
    );
  };

  const handleReject = async (helperId: string) => {
    Alert.alert(
      'Reject Helper',
      'Are you sure you want to reject this helper?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.put(`/admin/reject-helper/${helperId}`);
              Alert.alert('Success', 'Helper rejected');
              loadHelpers();
            } catch (error) {
              Alert.alert('Error', 'Failed to reject helper');
            }
          },
        },
      ]
    );
  };

  const handleDelete = async (helperId: string, helperName: string) => {
    Alert.alert(
      'Delete Helper Account',
      `Are you sure you want to permanently delete ${helperName}? This action cannot be undone and will delete all their data.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`/admin/delete-helper/${helperId}`);
              Alert.alert('Success', 'Helper account deleted');
              loadHelpers();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete helper');
            }
          },
        },
      ]
    );
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved':
        return '#34C759';
      case 'rejected':
        return '#FF3B30';
      case 'pending':
        return '#FF9500';
      default:
        return '#999';
    }
  };

  const renderHelper = ({ item }: { item: Helper }) => (
    <View style={styles.helperCard}>
      <View style={styles.helperHeader}>
        {item.profile_image ? (
          <Image source={{ uri: item.profile_image }} style={styles.helperImage} />
        ) : (
          <View style={[styles.helperImage, styles.placeholderImage]}>
            <Ionicons name="person" size={32} color="#999" />
          </View>
        )}
        <View style={styles.helperInfo}>
          <Text style={styles.helperName}>{item.name}</Text>
          <Text style={styles.helperEmail}>{item.email}</Text>
          {item.helper_id && (
            <Text style={styles.helperId}>ID: {item.helper_id}</Text>
          )}
        </View>
        <View style={[styles.statusBadge, { backgroundColor: `${getStatusColor(item.helper_profile?.account_status)}20` }]}>
          <Text style={[styles.statusText, { color: getStatusColor(item.helper_profile?.account_status) }]}>
            {item.helper_profile?.account_status || 'pending'}
          </Text>
        </View>
      </View>

      <View style={styles.helperDetails}>
        <View style={styles.detailRow}>
          <Ionicons name="briefcase" size={16} color="#007AFF" />
          <Text style={styles.detailText}>{item.helper_profile?.category || 'N/A'}</Text>
        </View>
        <View style={styles.detailRow}>
          <Ionicons name="location" size={16} color="#007AFF" />
          <Text style={styles.detailText}>{item.helper_profile?.location || 'N/A'}</Text>
        </View>
        <View style={styles.detailRow}>
          <Ionicons name="cash" size={16} color="#007AFF" />
          <Text style={styles.detailText}>${item.helper_profile?.hourly_rate || 0}/hr</Text>
        </View>
        {item.helper_profile?.skills && item.helper_profile.skills.length > 0 && (
          <View style={styles.skillsRow}>
            <Text style={styles.skillsLabel}>Skills: </Text>
            <Text style={styles.skillsText}>{item.helper_profile.skills.slice(0, 3).join(', ')}</Text>
          </View>
        )}
      </View>

      <View style={styles.actions}>
        {item.helper_profile?.account_status === 'pending' && (
          <>
            <TouchableOpacity
              style={[styles.actionButton, styles.approveButton]}
              onPress={() => handleApprove(item.id)}
            >
              <Ionicons name="checkmark-circle" size={20} color="#fff" />
              <Text style={styles.actionButtonText}>Approve</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, styles.rejectButton]}
              onPress={() => handleReject(item.id)}
            >
              <Ionicons name="close-circle" size={20} color="#fff" />
              <Text style={styles.actionButtonText}>Reject</Text>
            </TouchableOpacity>
          </>
        )}
        <TouchableOpacity
          style={[styles.actionButton, styles.deleteButton]}
          onPress={() => handleDelete(item.id, item.name)}
        >
          <Ionicons name="trash" size={20} color="#fff" />
          <Text style={styles.actionButtonText}>Delete</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#000" />
        </TouchableOpacity>
        <Text style={styles.title}>Admin Panel</Text>
        <View style={styles.placeholder} />
      </View>

      <View style={styles.filterContainer}>
        {(['pending', 'approved', 'rejected', 'all'] as const).map((status) => (
          <TouchableOpacity
            key={status}
            style={[styles.filterButton, filter === status && styles.filterButtonActive]}
            onPress={() => setFilter(status)}
          >
            <Text style={[styles.filterText, filter === status && styles.filterTextActive]}>
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {helpers.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="people-outline" size={64} color="#ccc" />
          <Text style={styles.emptyText}>No {filter} helpers</Text>
        </View>
      ) : (
        <FlatList
          data={helpers}
          renderItem={renderHelper}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => {
              setRefreshing(true);
              loadHelpers();
            }} />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  backButton: {
    padding: 4,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
  },
  placeholder: {
    width: 32,
  },
  filterContainer: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#fff',
    gap: 8,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
  },
  filterButtonActive: {
    backgroundColor: '#007AFF',
  },
  filterText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#666',
  },
  filterTextActive: {
    color: '#fff',
  },
  listContent: {
    padding: 16,
  },
  helperCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  helperHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  helperImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginRight: 12,
  },
  placeholderImage: {
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  helperInfo: {
    flex: 1,
  },
  helperName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  helperEmail: {
    fontSize: 13,
    color: '#666',
    marginBottom: 2,
  },
  helperId: {
    fontSize: 12,
    color: '#007AFF',
    fontWeight: '600',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  helperDetails: {
    gap: 8,
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailText: {
    fontSize: 14,
    color: '#666',
  },
  skillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  skillsLabel: {
    fontSize: 14,
    color: '#666',
    fontWeight: '600',
  },
  skillsText: {
    fontSize: 14,
    color: '#666',
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
    gap: 6,
  },
  approveButton: {
    backgroundColor: '#34C759',
  },
  rejectButton: {
    backgroundColor: '#FF9500',
  },
  deleteButton: {
    backgroundColor: '#FF3B30',
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginTop: 16,
  },
});
